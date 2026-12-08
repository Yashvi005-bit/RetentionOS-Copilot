import os
from datetime import datetime
from typing import List, Literal, TypedDict

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel


class SegmentRule(BaseModel):
    attribute: str
    operator: str
    value: str


class ChannelMessage(BaseModel):
    channel: Literal["WhatsApp", "Push", "Email"]
    header: str
    body: str
    cta_text: str


class StrategistOutput(BaseModel):
    leak_title: str
    leak_summary: str
    target_segment_name: str
    segment_rules: List[SegmentRule]
    campaigns: List[ChannelMessage]


class AgentState(TypedDict):
    analytics_summary: dict
    selected_leak: dict
    proposal: dict
    guardrail_feedback: str
    guardrail_passed: bool
    retry_count: int
    trace_logs: List[dict]


def _elapsed_ms(started_at: datetime) -> int:
    return max(0, int((datetime.now() - started_at).total_seconds() * 1000))


def _trace(state: AgentState, step: str, status: str, detail: str, duration_ms: int) -> list:
    return state.get("trace_logs", []) + [{
        "step": step,
        "status": status,
        "detail": detail,
        "duration_ms": duration_ms,
    }]


def _build_graph():
    if not os.getenv("GEMINI_API_KEY"):
        raise RuntimeError("GEMINI_API_KEY is missing. Add it to backend/.env and restart the API.")

    strategist = ChatGoogleGenerativeAI(
        model="gemini-2.5-flash",
        temperature=0.4,
    ).with_structured_output(StrategistOutput)

    def leak_detector_node(state: AgentState) -> dict:
        started_at = datetime.now()
        leaks = state["analytics_summary"].get("leaks", [])
        if not leaks:
            raise ValueError("Analytics summary contains no retention leaks to analyze.")
        selected = max(leaks, key=lambda leak: leak.get("estimated_revenue_at_risk", 0))
        detail = (
            "Selected " + selected.get("title", selected.get("leak_id", "retention leak"))
            + " as the highest-risk cohort (₹"
            + str(selected.get("estimated_revenue_at_risk", 0))
            + " at risk across "
            + str(selected.get("target_user_count", 0))
            + " users)."
        )
        return {
            "selected_leak": selected,
            "trace_logs": _trace(state, "leak_detector_node", "completed", detail, _elapsed_ms(started_at)),
        }

    def campaign_strategist_node(state: AgentState) -> dict:
        started_at = datetime.now()
        retry_note = state.get("guardrail_feedback", "")
        messages = [
            SystemMessage(content=(
                "You are a senior Indian e-commerce retention strategist. Create a practical, "
                "truthful recovery campaign for the selected cohort. Return exactly one message "
                "for each of WhatsApp, Push, and Email. Use concise, respectful copy; do not make "
                "unsupported discount or inventory claims. Keep Push body at 120 characters or less "
                "and WhatsApp body at 300 characters or less."
            )),
            HumanMessage(content=(
                "Selected leak and cohort context:\n"
                + str(state["selected_leak"])
                + "\n\nDataset funnel context:\n"
                + str(state["analytics_summary"].get("funnel", {}))
                + "\n\nGuardrail feedback from the previous attempt (if any):\n"
                + (retry_note or "None. This is the first attempt.")
            )),
        ]
        response = strategist.invoke(messages)
        proposal = response.model_dump()
        return {
            "proposal": proposal,
            "trace_logs": _trace(
                state,
                "campaign_strategist_node",
                "completed",
                "Generated tailored WhatsApp, Push, and Email recovery messages."
                + (" Updated copy using validator feedback." if state.get("retry_count", 0) else ""),
                _elapsed_ms(started_at),
            ),
        }

    def campaign_violations(proposal: dict) -> list:
        violations = []
        campaigns = proposal.get("campaigns", [])
        channels = [campaign.get("channel") for campaign in campaigns]
        for required_channel in ("WhatsApp", "Push", "Email"):
            if channels.count(required_channel) != 1:
                violations.append("Include exactly one " + required_channel + " message.")
        for campaign in campaigns:
            channel = campaign.get("channel", "")
            body = campaign.get("body", "")
            content = " ".join((campaign.get("header", ""), body, campaign.get("cta_text", "")))
            if channel == "Push" and len(body) > 120:
                violations.append("Keep Push body at 120 characters or fewer.")
            if channel == "WhatsApp" and len(body) > 300:
                violations.append("Keep WhatsApp body at 300 characters or fewer.")
            upper_content = content.upper()
            for phrase in ("FREE!!!", "BUY NOW", "URGENT!!!"):
                if phrase in upper_content:
                    violations.append("Remove spam phrase: " + phrase + ".")
            letters = [character for character in content if character.isalpha()]
            uppercase_letters = [character for character in letters if character.isupper()]
            if len(letters) >= 8 and len(uppercase_letters) / len(letters) > 0.6:
                violations.append("Avoid excessive all-caps text.")
        return list(dict.fromkeys(violations))

    def guardrail_validator_node(state: AgentState) -> dict:
        started_at = datetime.now()
        violations = campaign_violations(state.get("proposal", {}))
        if violations and state.get("retry_count", 0) < 2:
            retry_count = state.get("retry_count", 0) + 1
            feedback = "Please revise the campaign: " + " ".join(violations)
            return {
                "guardrail_passed": False,
                "guardrail_feedback": feedback,
                "retry_count": retry_count,
                "trace_logs": _trace(
                    state,
                    "guardrail_validator_node",
                    "retry",
                    feedback,
                    _elapsed_ms(started_at),
                ),
            }
        if violations:
            feedback = "Retry limit reached; unresolved checks: " + " ".join(violations)
            passed = True
        else:
            feedback = "All channel, length, spam-word, and capitalization checks passed."
            passed = True
        return {
            "guardrail_passed": passed,
            "guardrail_feedback": feedback,
            "trace_logs": _trace(
                state,
                "guardrail_validator_node",
                "passed" if not violations else "retry_limit_reached",
                feedback,
                _elapsed_ms(started_at),
            ),
        }

    graph = StateGraph(AgentState)
    graph.add_node("leak_detector_node", leak_detector_node)
    graph.add_node("campaign_strategist_node", campaign_strategist_node)
    graph.add_node("guardrail_validator_node", guardrail_validator_node)
    graph.add_edge(START, "leak_detector_node")
    graph.add_edge("leak_detector_node", "campaign_strategist_node")
    graph.add_edge("campaign_strategist_node", "guardrail_validator_node")
    graph.add_conditional_edges(
        "guardrail_validator_node",
        lambda state: "retry" if state.get("trace_logs", [])[-1]["status"] == "retry" else "end",
        {"retry": "campaign_strategist_node", "end": END},
    )
    return graph.compile()


def run_retention_agent(analytics_summary: dict) -> AgentState:
    graph = _build_graph()
    initial_state: AgentState = {
        "analytics_summary": analytics_summary,
        "selected_leak": {},
        "proposal": {},
        "guardrail_feedback": "",
        "guardrail_passed": False,
        "retry_count": 0,
        "trace_logs": [],
    }
    return graph.invoke(initial_state)
