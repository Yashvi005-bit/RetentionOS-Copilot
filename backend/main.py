from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from agent import ChannelMessage, run_retention_agent
from analytics import analyze_events_from_csv_text
from generate_data import generate_mock_csv


BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

app = FastAPI(title="RetentionOS Copilot API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

active_csv_text = None
latest_analytics = None


class FunnelResponse(BaseModel):
    product_viewed: int
    added_to_cart: int
    checkout_started: int
    order_completed: int


class SampleUser(BaseModel):
    user_id: str
    name: str
    cart_value: float
    whatsapp_opt_in: bool


class LeakResponse(BaseModel):
    leak_id: str
    title: str
    leak_type: str
    summary: str
    target_user_count: int
    estimated_revenue_at_risk: float
    whatsapp_eligible_count: int
    sample_users: list[SampleUser]


class PreviewRow(BaseModel):
    user_id: str
    name: str
    event_name: str
    timestamp: str
    cart_value: float
    past_orders: int
    whatsapp_opt_in: bool


class AnalyticsResponse(BaseModel):
    total_events: int
    total_users: int
    funnel: FunnelResponse
    overall_dropoff_pct: float
    leaks: list[LeakResponse]
    preview_rows: list[PreviewRow]


class TraceEntry(BaseModel):
    step: str
    status: str
    detail: str
    duration_ms: int


class AgentAnalyzeResponse(BaseModel):
    proposal: dict
    selected_leak: dict
    guardrail_passed: bool
    retry_count: int
    trace_logs: list[TraceEntry]


class CampaignApproveRequest(BaseModel):
    target_segment_name: str
    campaigns: list[ChannelMessage]
    sample_users: list[SampleUser]
    target_user_count: int


class DispatchLog(BaseModel):
    user_id: str
    name: str
    channel: str
    status: str
    detail: str
    timestamp: str


class CampaignApproveResponse(BaseModel):
    target_segment_name: str
    target_user_count: int
    dispatched_count: int
    dispatch_logs: list[DispatchLog]


def _analyze_and_store(csv_text: str) -> dict:
    global active_csv_text, latest_analytics
    try:
        analytics = analyze_events_from_csv_text(csv_text)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    active_csv_text = csv_text
    latest_analytics = analytics
    return analytics


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/")
def root() -> dict:
    return {
        "name": "RetentionOS Copilot API",
        "status": "ok",
        "docs": "/docs",
        "health": "/api/health",
        "frontend": "http://localhost:5173",
    }


@app.post("/api/dataset/load-demo", response_model=AnalyticsResponse)
def load_demo_dataset() -> dict:
    dataset_path = BASE_DIR / "mock_events.csv"
    if not dataset_path.exists():
        generate_mock_csv(str(dataset_path))
    try:
        csv_text = dataset_path.read_text(encoding="utf-8")
    except OSError as error:
        raise HTTPException(status_code=500, detail="Unable to read the generated demo dataset.") from error
    return _analyze_and_store(csv_text)


@app.post("/api/dataset/upload", response_model=AnalyticsResponse)
async def upload_dataset(file: UploadFile = File(...)) -> dict:
    try:
        csv_text = (await file.read()).decode("utf-8-sig")
    except UnicodeDecodeError as error:
        raise HTTPException(status_code=400, detail="Upload must be a UTF-8 encoded CSV file.") from error
    return _analyze_and_store(csv_text)


@app.post("/api/agent/analyze", response_model=AgentAnalyzeResponse)
def analyze_with_agent() -> dict:
    if latest_analytics is None:
        raise HTTPException(status_code=400, detail="Load or upload a dataset before running the retention agent.")
    try:
        result = run_retention_agent(latest_analytics)
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {
        "proposal": result["proposal"],
        "selected_leak": result["selected_leak"],
        "guardrail_passed": result["guardrail_passed"],
        "retry_count": result["retry_count"],
        "trace_logs": result["trace_logs"],
    }


@app.post("/api/campaigns/approve", response_model=CampaignApproveResponse)
def approve_campaign(request: CampaignApproveRequest) -> dict:
    channel_messages = {campaign.channel: campaign for campaign in request.campaigns}
    dispatch_logs = []
    now = datetime.now().astimezone().isoformat()
    for user in request.sample_users:
        if user.whatsapp_opt_in and "WhatsApp" in channel_messages:
            campaign = channel_messages["WhatsApp"]
            dispatch_logs.append({
                "user_id": user.user_id,
                "name": user.name,
                "channel": "WhatsApp",
                "status": "delivered",
                "detail": "WhatsApp recovery message queued: " + campaign.header,
                "timestamp": now,
            })
        else:
            for channel in ("Push", "Email"):
                if channel in channel_messages:
                    campaign = channel_messages[channel]
                    dispatch_logs.append({
                        "user_id": user.user_id,
                        "name": user.name,
                        "channel": channel,
                        "status": "delivered",
                        "detail": "Fallback message queued: " + campaign.header,
                        "timestamp": now,
                    })
    return {
        "target_segment_name": request.target_segment_name,
        "target_user_count": request.target_user_count,
        "dispatched_count": len(dispatch_logs),
        "dispatch_logs": dispatch_logs,
    }
