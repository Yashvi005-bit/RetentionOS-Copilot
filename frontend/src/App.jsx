import { useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock3,
  Database,
  FileUp,
  Mail,
  MessageCircle,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";

const API_BASE = "https://retentionos-copilot.onrender.com";
const CHANNELS = ["WhatsApp", "Push", "Email"];
const TRACE_STEPS = [
  { key: "scan", title: "Funnel & Cohort Scan", icon: BarChart3 },
  { key: "leak_detector_node", title: "Revenue Leak Detection", icon: Activity },
  { key: "campaign_strategist_node", title: "Multi-Channel Copy Generation", icon: Sparkles },
  { key: "guardrail_validator_node", title: "Policy & Guardrail Validation", icon: ShieldCheck },
];

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.detail || `Request failed (${response.status}).`);
  }
  return payload;
}

function IconButton({ icon: Icon, children, onClick, disabled, primary = false, className = "" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
        primary
          ? "border border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700"
          : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
      } ${className}`}
    >
      <Icon size={16} />
      {children}
    </button>
  );
}

function StatCard({ label, value, note, icon: Icon, accent }) {
  return (
    <section className="bg-white px-5 py-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="heading-font mt-2 text-2xl font-semibold text-slate-900">{value}</p>
          <p className="mt-1 min-h-8 text-xs leading-4 text-slate-500">{note}</p>
        </div>
        <span className="p-0.5 text-slate-500">
          <Icon size={17} />
        </span>
      </div>
    </section>
  );
}

function FunnelCard({ funnel }) {
  const stages = [
    { key: "product_viewed", label: "Viewed", color: "bg-indigo-600" },
    { key: "added_to_cart", label: "Cart", color: "bg-indigo-600" },
    { key: "checkout_started", label: "Checkout", color: "bg-indigo-600" },
    { key: "order_completed", label: "Purchased", color: "bg-indigo-600" },
  ];
  const max = Math.max(1, funnel?.product_viewed || 0);
  return (
    <section className="bg-white px-5 py-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">Conversion funnel</p>
          <p className="mt-2 text-sm font-semibold text-slate-800">Journey progression</p>
        </div>
        <span className="p-0.5 text-slate-500"><ShoppingBag size={17} /></span>
      </div>
      <div className="mt-3 space-y-2">
        {stages.map((stage, index) => {
          const count = funnel?.[stage.key] || 0;
          return (
            <div key={stage.key} className="grid grid-cols-[62px_1fr_34px] items-center gap-2 text-xs">
              <span className="text-slate-500">{stage.label}</span>
              <div className="h-2 overflow-hidden rounded-md bg-slate-100">
                <div className={`${stage.color} h-full rounded-md`} style={{ width: `${Math.max(count ? 5 : 0, (count / max) * 100)}%`, opacity: `${0.55 + (3 - index) * 0.12}` }} />
              </div>
              <span className="text-right font-semibold text-slate-700">{count}</span>
              {index < stages.length - 1 && <span className="sr-only">Next funnel stage</span>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TracePanel({ analytics, agentResult, running }) {
  const traceByStep = useMemo(() => {
    const entries = {};
    for (const entry of agentResult?.trace_logs || []) {
      entries[entry.step] = entry;
    }
    return entries;
  }, [agentResult]);
  return (
    <section className="h-full rounded-lg border border-slate-200/80 bg-white p-5">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600"><Activity size={17} /></span>
            <h2 className="heading-font text-base font-extrabold text-slate-900">Agent execution</h2>
          </div>
          <p className="ml-11 mt-1 text-xs text-slate-500">LangGraph reasoning trace</p>
        </div>
        {agentResult && (
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${agentResult.guardrail_passed ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
            {agentResult.guardrail_passed ? "Guardrails passed" : "Review required"}
          </span>
        )}
      </div>

      <div className="mt-7 space-y-0">
        {TRACE_STEPS.map((step, index) => {
          const record = step.key === "scan" ? null : traceByStep[step.key];
          const isScanDone = Boolean(analytics);
          const isActive = running && (index === 0 || !agentResult);
          const done = step.key === "scan" ? isScanDone : Boolean(record);
          const retry = record?.status === "retry";
          const StepIcon = step.icon;
          return (
            <div key={step.key} className="relative flex gap-3 pb-6 last:pb-0">
              {index < TRACE_STEPS.length - 1 && <span className={`absolute left-[13px] top-7 h-[calc(100%-10px)] w-px ${done ? "bg-indigo-200" : "bg-slate-200"}`} />}
              <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${done ? "border-indigo-100 bg-indigo-50 text-indigo-600" : isActive ? "border-indigo-200 bg-indigo-50 text-indigo-600" : "border-slate-200 bg-white text-slate-400"}`}>
                {done && !retry ? <Check size={14} /> : isActive ? <RefreshCw className="animate-spin" size={13} /> : <StepIcon size={14} />}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className={`text-sm font-semibold ${done ? "text-slate-800" : "text-slate-500"}`}>{index + 1}. {step.title}</p>
                  {record && <span className="text-[11px] text-slate-400">{record.duration_ms} ms</span>}
                </div>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  {record?.detail || (step.key === "scan" && analytics
                    ? `${analytics.total_events.toLocaleString()} events scanned across ${analytics.total_users.toLocaleString()} users.`
                    : isActive ? "Agent is processing this step…" : "Waiting for agent run")}
                </p>
                {retry && <span className="mt-2 inline-flex rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">Retry {agentResult?.retry_count || 1}</span>}
              </div>
            </div>
          );
        })}
      </div>
      {agentResult && (
        <div className="mt-6 flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-3">
          <span className="text-xs font-medium text-slate-600">Guardrail retries</span>
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-slate-700 shadow-sm">{agentResult.retry_count}</span>
        </div>
      )}
    </section>
  );
}

function MessagePreview({ channel, campaign }) {
  if (channel === "WhatsApp") {
    return (
      <div className="mx-auto w-full max-w-[230px] rounded-[26px] border-[5px] border-slate-800 bg-[#e8f3ec] p-2.5 shadow-lg">
        <div className="mb-3 flex justify-center"><span className="h-1 w-12 rounded-full bg-slate-700" /></div>
        <div className="mb-2 rounded-lg bg-white/80 px-2 py-1 text-center text-[9px] font-bold text-slate-500">RetentionOS Store</div>
        <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#d7f8c6] p-3 text-xs leading-5 text-slate-700 shadow-sm">
          {campaign?.body || "Your message preview appears here."}
          <div className="mt-1 text-right text-[9px] text-slate-400">now ✓✓</div>
        </div>
        <div className="mt-3 rounded-full bg-white px-3 py-2 text-[10px] text-slate-400">Message</div>
      </div>
    );
  }
  if (channel === "Push") {
    return (
      <div className="mx-auto w-full max-w-[250px] rounded-[26px] border-[5px] border-slate-800 bg-gradient-to-b from-indigo-50 to-white p-3 shadow-lg">
        <div className="mb-7 flex justify-center"><span className="h-1 w-12 rounded-full bg-slate-700" /></div>
        <div className="rounded-2xl border border-white bg-white/95 p-3 shadow-md">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-indigo-600 p-1.5 text-white"><ShoppingBag size={12} /></span>
            <span className="text-[10px] font-bold text-slate-600">RETENTIONOS · NOW</span>
          </div>
          <p className="mt-2 text-xs font-bold text-slate-800">{campaign?.header || "A little something for you"}</p>
          <p className="mt-1 text-xs leading-4 text-slate-600">{campaign?.body || "Your push preview appears here."}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-[270px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
      <div className="border-b border-slate-100 bg-slate-50 px-4 py-3 text-[10px] font-semibold text-slate-500">INBOX · 1 new message</div>
      <div className="p-4">
        <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-indigo-600"><Mail size={15} /></div>
        <p className="text-sm font-bold text-slate-800">{campaign?.header || "A note from our team"}</p>
        <p className="mt-1 text-[10px] text-slate-400">from RetentionOS Store</p>
        <p className="mt-4 whitespace-pre-wrap text-xs leading-5 text-slate-600">{campaign?.body || "Your email preview appears here."}</p>
        <button type="button" className="mt-4 rounded-lg bg-indigo-600 px-3 py-2 text-[10px] font-bold text-white">{campaign?.cta_text || "Explore"}</button>
      </div>
    </div>
  );
}

function CampaignEditor({ proposal, setProposal }) {
  const [activeChannel, setActiveChannel] = useState("WhatsApp");
  const campaign = proposal?.campaigns?.find((item) => item.channel === activeChannel);
  const updateCampaign = (field, value) => {
    setProposal((current) => ({
      ...current,
      campaigns: (current?.campaigns || []).map((item) =>
        item.channel === activeChannel ? { ...item, [field]: value } : item,
      ),
    }));
  };
  const maxLength = activeChannel === "Push" ? 120 : activeChannel === "WhatsApp" ? 300 : null;
  const overLimit = maxLength !== null && (campaign?.body?.length || 0) > maxLength;
  const ChannelIcon = activeChannel === "WhatsApp" ? MessageCircle : activeChannel === "Push" ? Radio : Mail;
  return (
    <div>
      <div className="flex gap-1 rounded-md border border-slate-200 bg-slate-50 p-1">
        {CHANNELS.map((channel) => (
          <button
            type="button"
            key={channel}
            onClick={() => setActiveChannel(channel)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium transition ${channel === activeChannel ? "border border-slate-200 bg-white text-slate-900" : "text-slate-500 hover:text-slate-700"}`}
          >
            {channel === "WhatsApp" ? <MessageCircle size={13} /> : channel === "Push" ? <Radio size={13} /> : <Mail size={13} />}
            {channel}
          </button>
        ))}
      </div>
      {campaign ? (
        <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_230px]">
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">Header</span>
              <input
                value={campaign.header}
                onChange={(event) => updateCampaign("header", event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-400"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">Message body</span>
              <textarea
                rows={5}
                value={campaign.body}
                onChange={(event) => updateCampaign("body", event.target.value)}
                className={`w-full resize-y rounded-xl border bg-white px-3 py-2.5 text-sm leading-5 text-slate-800 outline-none transition focus:border-indigo-400 ${overLimit ? "border-rose-400" : "border-slate-200"}`}
              />
              <span className={`mt-1 block text-right text-[11px] ${overLimit ? "font-bold text-rose-600" : "text-slate-400"}`}>
                {campaign.body.length}{maxLength ? ` / ${maxLength}` : ""} characters
              </span>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">CTA text</span>
              <input
                value={campaign.cta_text}
                onChange={(event) => updateCampaign("cta_text", event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-400"
              />
            </label>
          </div>
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <ChannelIcon size={13} /> Live preview
            </div>
            <MessagePreview channel={activeChannel} campaign={campaign} />
          </div>
        </div>
      ) : (
        <div className="mt-5 min-h-32 rounded-lg border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">Run the agent to create channel messages.</div>
      )}
    </div>
  );
}

export default function App() {
  const [analytics, setAnalytics] = useState(null);
  const [agentResult, setAgentResult] = useState(null);
  const [proposal, setProposal] = useState(null);
  const [dispatch, setDispatch] = useState(null);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [running, setRunning] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef(null);
  const highestRisk = Math.max(0, ...(analytics?.leaks || []).map((leak) => leak.estimated_revenue_at_risk));
  const selectedLeak = agentResult?.selected_leak;

  const loadDemo = async () => {
    setLoadingDemo(true);
    setError("");
    setAgentResult(null);
    setProposal(null);
    setDispatch(null);
    try {
      setAnalytics(await requestJson("/api/dataset/load-demo", { method: "POST" }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoadingDemo(false);
    }
  };

  const uploadFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    setAgentResult(null);
    setProposal(null);
    setDispatch(null);
    const formData = new FormData();
    formData.append("file", file);
    try {
      setAnalytics(await requestJson("/api/dataset/upload", { method: "POST", body: formData }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const runAgent = async () => {
    setRunning(true);
    setError("");
    setDispatch(null);
    setAgentResult(null);
    setProposal(null);
    try {
      const result = await requestJson("/api/agent/analyze", { method: "POST" });
      setAgentResult(result);
      setProposal(result.proposal);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setRunning(false);
    }
  };

  const approveCampaign = async () => {
    if (!proposal || !selectedLeak) return;
    setApproving(true);
    setError("");
    try {
      const result = await requestJson("/api/campaigns/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_segment_name: proposal.target_segment_name,
          campaigns: proposal.campaigns,
          sample_users: selectedLeak.sample_users,
          target_user_count: selectedLeak.target_user_count,
        }),
      });
      setDispatch(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-14 max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-accent"><Zap size={16} /></div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="heading-font text-base font-semibold text-slate-900">RetentionOS Copilot</h1>
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">Agentic MarTech Engine</span>
              </div>
              <p className="hidden text-[11px] text-slate-500 sm:block">Revenue retention, intelligently orchestrated.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <IconButton icon={Database} onClick={loadDemo} disabled={loadingDemo || uploading}>
              {loadingDemo ? "Loading…" : "Load Demo Dataset"}
            </IconButton>
            <input ref={fileInput} type="file" accept=".csv,text/csv" className="hidden" onChange={uploadFile} />
            <IconButton icon={FileUp} onClick={() => fileInput.current?.click()} disabled={loadingDemo || uploading}>
              {uploading ? "Uploading…" : "Upload CSV"}
            </IconButton>
            <IconButton icon={running ? RefreshCw : Sparkles} onClick={runAgent} disabled={!analytics || running} primary>
              <span className={running ? "animate-spin" : "hidden"}><RefreshCw size={15} /></span>
              {running ? "Agent Running…" : "Run AI Retention Agent"}
            </IconButton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-5 pb-12 pt-7 lg:px-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="heading-font text-[28px] font-semibold leading-9 text-slate-900">Revenue recovery command center</h2>
            <p className="mt-1 text-sm text-slate-500">Find at-risk customers, generate compliant campaigns, and launch the journey.</p>
          </div>
          <div className={`inline-flex items-center gap-2 rounded-md border px-2 py-1 text-xs font-medium ${analytics ? "border-slate-200 bg-slate-50 text-slate-700" : "border-slate-200 bg-white text-slate-500"}`}>
            <span className={`h-2 w-2 rounded-sm ${analytics ? "bg-indigo-600" : "bg-slate-300"}`} />
            {analytics ? `${analytics.total_events.toLocaleString()} events loaded` : "No dataset loaded"}
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 shrink-0" size={17} />
            <span>{error}</span>
            <button type="button" className="ml-auto font-bold text-rose-700" onClick={() => setError("")}>Dismiss</button>
          </div>
        )}

        <div className="top-metrics grid sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total tracked users" value={analytics ? analytics.total_users.toLocaleString() : "—"} note={analytics ? `${analytics.total_events.toLocaleString()} event records analyzed` : "Load a dataset to begin"} icon={Users} accent="bg-indigo-50 text-indigo-600" />
          <StatCard label="Funnel drop-off rate" value={analytics ? `${analytics.overall_dropoff_pct}%` : "—"} note="Viewed, but did not complete an order" icon={ArrowDown} accent="bg-amber-50 text-amber-600" />
          <StatCard label="Highest revenue at risk" value={analytics ? money(highestRisk) : "—"} note={analytics ? `${analytics.leaks.length} retention cohorts detected` : "Awaiting dataset analysis"} icon={Activity} accent="bg-rose-50 text-rose-600" />
          <FunnelCard funnel={analytics?.funnel} />
        </div>

        <div className="mb-3 mt-8 flex items-center justify-between">
          <h2 className="heading-font text-lg font-extrabold text-slate-900">Agent workspace</h2>
          {agentResult && <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700"><BadgeCheck size={15} /> Analysis complete</span>}
        </div>
        <div className="grid items-start gap-5 xl:grid-cols-[0.8fr_1.7fr]">
          <TracePanel analytics={analytics} agentResult={agentResult} running={running} />

          <section className="overflow-hidden rounded-lg border border-slate-200/80 bg-white">
            <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-violet-50 p-2 text-violet-600"><Sparkles size={17} /></span>
                    <h2 className="heading-font text-base font-extrabold text-slate-900">Campaign studio</h2>
                  </div>
                  <p className="ml-11 mt-1 text-xs text-slate-500">Human-in-the-loop campaign review</p>
                </div>
                {proposal && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-violet-700">AI proposal</span>}
              </div>

              {selectedLeak ? (
                <div className="mt-5 rounded-lg border border-rose-100 bg-rose-50 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      <span className="mt-0.5 rounded-lg bg-white p-2 text-rose-600 shadow-sm"><Activity size={17} /></span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-slate-900">{proposal?.leak_title || selectedLeak.title}</h3>
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">{selectedLeak.target_user_count} users</span>
                        </div>
                        <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">{proposal?.leak_summary || selectedLeak.summary}</p>
                      </div>
                    </div>
                    <div className="shrink-0 rounded-lg bg-white/80 px-3 py-2">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Revenue at risk</p>
                      <p className="mt-0.5 text-sm font-extrabold text-rose-700">{money(selectedLeak.estimated_revenue_at_risk)}</p>
                    </div>
                  </div>
                  {proposal?.segment_rules?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {proposal.segment_rules.map((rule, index) => (
                        <span key={`${rule.attribute}-${index}`} className="rounded-md border border-white bg-white/75 px-2 py-1 font-mono text-[10px] font-semibold text-slate-600">
                          {rule.attribute} {rule.operator} {rule.value}
                        </span>
                      ))}
                    </div>
                  )}
                  {proposal?.target_segment_name && <p className="mt-3 text-[11px] font-semibold text-slate-600">Target segment: <span className="text-indigo-700">{proposal.target_segment_name}</span></p>}
                </div>
              ) : (
                <div className="mt-5 flex min-h-24 items-center justify-center rounded-lg border border-slate-200 bg-slate-50/70 p-5 text-center">
                  <span className="mr-3 text-slate-400"><Sparkles size={17} /></span>
                  <div>
                    <p className="text-sm font-semibold text-slate-700">{running ? "Analyzing retention opportunities…" : "Your detected revenue leak will appear here"}</p>
                    <p className="mt-1 text-xs text-slate-500">{analytics ? "Run the AI retention agent to create a campaign proposal." : "Load the demo dataset or upload your own event CSV."}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-5 sm:px-6">
              <CampaignEditor proposal={proposal} setProposal={setProposal} />
              {agentResult?.trace_logs?.some((entry) => entry.status === "retry_limit_reached") && (
                <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{agentResult.trace_logs.find((entry) => entry.status === "retry_limit_reached")?.detail}</div>
              )}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck size={15} className={agentResult?.guardrail_passed ? "text-emerald-600" : "text-slate-400"} />
                  {agentResult?.guardrail_passed ? "Policy checks completed" : "Review generated copy before launch"}
                </div>
                <button
                  type="button"
                  onClick={approveCampaign}
                  disabled={!proposal || approving || !agentResult?.guardrail_passed}
                  className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-200 disabled:text-slate-500"
                >
                  {approving ? <RefreshCw className="animate-spin" size={16} /> : <Send size={15} />}
                  {approving ? "Launching…" : "Approve & Launch Retention Journey"}
                  {!approving && <ArrowRight size={15} />}
                </button>
              </div>
            </div>

            {dispatch && (
              <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-5 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-emerald-100 p-2 text-emerald-700"><CheckCircle2 size={17} /></span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Live journey dispatch log</h3>
                      <p className="text-xs text-slate-500">{dispatch.target_segment_name} · {dispatch.target_user_count} audience members</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">{dispatch.dispatched_count} messages simulated</span>
                </div>
                <div className="scrollbar-thin mt-4 max-h-64 space-y-2 overflow-y-auto">
                  {dispatch.dispatch_logs.map((entry, index) => (
                    <div key={`${entry.user_id}-${entry.channel}-${index}`} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 bg-white px-3 py-2.5">
                      <span className={`rounded-lg p-2 ${entry.channel === "WhatsApp" ? "bg-emerald-50 text-emerald-600" : entry.channel === "Push" ? "bg-indigo-50 text-indigo-600" : "bg-sky-50 text-sky-600"}`}>
                        {entry.channel === "WhatsApp" ? <MessageCircle size={14} /> : entry.channel === "Push" ? <Radio size={14} /> : <Mail size={14} />}
                      </span>
                      <div className="min-w-[110px] flex-1">
                        <p className="text-xs font-bold text-slate-800">{entry.name} <span className="font-normal text-slate-400">· {entry.user_id}</span></p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{entry.detail}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-700"><CheckCircle2 size={12} /> {entry.status}</span>
                      <time className="text-[10px] text-slate-400">{new Date(entry.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
                    </div>
                  ))}
                  {dispatch.dispatch_logs.length === 0 && <p className="rounded-xl bg-white p-4 text-center text-xs text-slate-500">No sample users were available for the simulated dispatch.</p>}
                </div>
              </div>
            )}
          </section>
        </div>

        {analytics && (
          <section className="mt-6 overflow-hidden rounded-lg border border-slate-200/80 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <Database size={16} className="text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-800">Dataset event preview</h2>
              </div>
              <span className="text-xs text-slate-400">Showing first {analytics.preview_rows.length} rows</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>{["User", "Event", "Timestamp", "Cart value", "Past orders", "WhatsApp"].map((label) => <th key={label} className="px-5 py-3 font-semibold">{label}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.preview_rows.map((row, index) => (
                    <tr key={`${row.user_id}-${row.event_name}-${index}`} className="text-slate-600">
                      <td className="px-5 py-3"><span className="font-semibold text-slate-800">{row.name}</span><span className="ml-2 text-slate-400">{row.user_id}</span></td>
                      <td className="px-5 py-3"><span className="rounded-md bg-indigo-50 px-2 py-1 font-medium text-indigo-700">{row.event_name.replaceAll("_", " ")}</span></td>
                      <td className="px-5 py-3">{new Date(row.timestamp).toLocaleString()}</td>
                      <td className="px-5 py-3">{money(row.cart_value)}</td>
                      <td className="px-5 py-3">{row.past_orders}</td>
                      <td className="px-5 py-3">{row.whatsapp_opt_in ? <span className="text-emerald-600">Opted in</span> : <span className="text-slate-400">No</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>RetentionOS Copilot · Agent-assisted decisions, human-approved launches</span>
          <span className="inline-flex items-center gap-1"><Circle size={7} fill="currentColor" /> API-connected workspace</span>
        </footer>
      </main>
    </div>
  );
}
