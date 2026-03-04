import { useState } from "react";
import {
  Zap,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  Wrench,
  Tag,
  Inbox,
  Folder,
  ScanLine,
  FileText,
  Activity,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { useTriageQueue } from "@/hooks/use-triage-queue";
import { SEVERITY_CONFIG, STATE_CONFIG, DISMISSAL_REASONS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/ui/markdown-renderer";
import type { Severity, DismissalReason } from "@/lib/types";

type Tab = "description" | "remediation" | "identifiers";

const SEVERITY_BORDER: Record<string, string> = {
  critical: "border-t-red-500",
  high: "border-t-orange-500",
  medium: "border-t-yellow-500",
  low: "border-t-blue-500",
  info: "border-t-slate-500",
  unknown: "border-t-slate-500",
};

export default function TriagePage() {
  const { currentVuln, detail, detailLoading, listLoading, executeAction, store } =
    useTriageQueue();
  const [tab, setTab] = useState<Tab>("description");
  const [dismissOpen, setDismissOpen] = useState(false);
  const [dismissReason, setDismissReason] = useState<DismissalReason | "">("");
  const [dismissComment, setDismissComment] = useState("");

  const handleAction = async (action: "Confirm" | "Resolve") => {
    await executeAction(action);
    setDismissOpen(false);
  };

  const handleDismiss = async () => {
    if (!dismissReason || !dismissComment.trim()) return;
    await executeAction("Dismiss", dismissComment, dismissReason as DismissalReason);
    setDismissOpen(false);
    setDismissReason("");
    setDismissComment("");
  };

  const handleSkip = () => {
    store.next();
    setDismissOpen(false);
    setTab("description");
  };

  // Loading
  if (listLoading) {
    return (
      <div className="space-y-4 animate-fade-in">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" /> Triage Queue
        </h1>
        <div className="h-64 bg-card border border-border rounded-xl animate-pulse" />
      </div>
    );
  }

  // Empty
  if (!currentVuln || store.queue.length === 0) {
    return (
      <div className="space-y-4 animate-fade-in">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Zap className="w-5 h-5 text-primary" /> Triage Queue
        </h1>
        {/* Toolbar */}
        <TriageToolbar store={store} />
        <div className="flex flex-col items-center justify-center py-20 glass rounded-xl">
          <div className="w-14 h-14 rounded-full bg-green-500/10 flex items-center justify-center mb-4">
            <Inbox className="w-7 h-7 text-green-500" />
          </div>
          <div className="text-base font-semibold mb-1">All caught up!</div>
          <div className="text-sm text-muted-foreground">
            {store.processedCount > 0
              ? `${store.processedCount} vulnerabilities reviewed this session.`
              : "No unreviewed vulnerabilities match your filters."}
          </div>
        </div>
      </div>
    );
  }

  const sevCfg = SEVERITY_CONFIG[currentVuln.severity];
  const stateCfg = STATE_CONFIG[currentVuln.state];
  const borderColor = SEVERITY_BORDER[currentVuln.severity] ?? SEVERITY_BORDER.unknown;
  const age = Math.floor((Date.now() / 1000 - currentVuln.detected_at) / 86400);

  return (
    <div className="space-y-4 animate-fade-in">
      <h1 className="text-xl font-bold flex items-center gap-2">
        <Zap className="w-5 h-5 text-primary" /> Triage Queue
      </h1>

      {/* Toolbar */}
      <TriageToolbar store={store} />

      {/* Card */}
      <div className={cn("glass border-t-2 rounded-xl", borderColor)}>
        {/* Header */}
        <div className="px-6 py-5 border-b border-border/60">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border", sevCfg.bgClass)}>
              {sevCfg.label}
            </span>
            <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-semibold border border-border", stateCfg.color)}>
              {stateCfg.label}
            </span>
            {currentVuln.kev && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border border-red-500/20 bg-red-500/10 text-red-500 uppercase tracking-wide">
                KEV
              </span>
            )}
            {currentVuln.epss_score != null && currentVuln.epss_score > 0.5 && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border border-orange-500/20 bg-orange-500/10 text-orange-500">
                EPSS {currentVuln.epss_score.toFixed(2)}
              </span>
            )}
          </div>

          <h2 className="text-lg font-bold leading-tight mb-3">{currentVuln.title}</h2>

          {/* Meta row */}
          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Folder className="w-3 h-3" /> {currentVuln.project_name}
            </span>
            <span className="flex items-center gap-1.5">
              <ScanLine className="w-3 h-3" /> {currentVuln.scanner_name}
            </span>
            <span className="flex items-center gap-1.5 font-mono">
              <FileText className="w-3 h-3" />
              {currentVuln.location_file}
              {currentVuln.location_line ? `:${currentVuln.location_line}` : ""}
            </span>
            {currentVuln.epss_score != null && (
              <span className="flex items-center gap-1.5">
                <Activity className="w-3 h-3" /> EPSS: {currentVuln.epss_score.toFixed(4)}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Clock className="w-3 h-3" />
              <span className={cn(age > 30 ? "text-red-500 font-semibold" : "")}>{age}d</span>
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-border/60">
          <div className="flex gap-1">
            {([
              { key: "description" as Tab, label: "Description", icon: Info },
              { key: "remediation" as Tab, label: "Remediation", icon: Wrench },
              { key: "identifiers" as Tab, label: "Identifiers", icon: Tag },
            ]).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-all duration-200 -mb-px",
                    tab === t.key
                      ? "border-primary text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab content */}
        <div className="px-6 py-5 min-h-[200px] max-h-[400px] overflow-y-auto">
          {detailLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
            </div>
          ) : (
            <>
              {tab === "description" && (
                <div>
                  {detail?.description ? (
                    <MarkdownRenderer content={detail.description} />
                  ) : (
                    <EmptyTab icon={Info} text="No description available for this vulnerability." />
                  )}
                </div>
              )}

              {tab === "remediation" && (
                <div>
                  {detail?.solution ? (
                    <div className="border-l-2 border-green-500/40 bg-green-500/5 rounded-r-lg px-5 py-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Wrench className="w-4 h-4 text-green-500" />
                        <span className="text-xs font-semibold text-green-500 uppercase tracking-wider">
                          Recommended solution
                        </span>
                      </div>
                      <MarkdownRenderer content={detail.solution} />
                    </div>
                  ) : (
                    <EmptyTab icon={Wrench} text="No remediation suggestions available." />
                  )}
                </div>
              )}

              {tab === "identifiers" && (
                <div>
                  {detail?.identifiers && detail.identifiers.length > 0 ? (
                    <div className="space-y-2">
                      {detail.identifiers.map((ident) => (
                        <div key={ident.name} className="text-sm">
                          {ident.url ? (
                            <a
                              href={ident.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:text-primary/80 font-mono flex items-center gap-1.5 transition-colors"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              {ident.name}
                            </a>
                          ) : (
                            <span className="text-muted-foreground font-mono">
                              {ident.name}
                            </span>
                          )}
                        </div>
                      ))}
                      {detail.links.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-border/60 space-y-2">
                          {detail.links.map((l, i) => (
                            <a
                              key={i}
                              href={l.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 transition-colors"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              {l.name || l.url}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <EmptyTab icon={Tag} text="No identifiers available." />
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Actions footer */}
        <div className="px-6 py-4 bg-secondary/30 border-t border-border/60">
          {!dismissOpen ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleAction("Confirm")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-primary/30 bg-primary/10 text-primary text-sm font-semibold hover:bg-primary/20 transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm
                </button>
                <button
                  onClick={() => setDismissOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm font-semibold hover:bg-red-500/20 transition-all"
                >
                  <XCircle className="w-4 h-4" />
                  Dismiss
                </button>
                <button
                  onClick={() => handleAction("Resolve")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-green-500/30 bg-green-500/10 text-green-400 text-sm font-semibold hover:bg-green-500/20 transition-all"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Resolve
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => store.previous()}
                  disabled={store.currentIndex <= 0}
                  className="p-2 rounded-lg border border-border text-muted-foreground hover:bg-accent/50 disabled:opacity-20 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={handleSkip}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border text-muted-foreground text-sm font-medium hover:bg-accent/50 transition-all"
                >
                  <SkipForward className="w-4 h-4" />
                  Skip
                </button>
                <button
                  onClick={() => store.next()}
                  disabled={store.currentIndex >= store.queue.length - 1}
                  className="p-2 rounded-lg border border-border text-muted-foreground hover:bg-accent/50 disabled:opacity-20 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            /* Dismiss inline form */
            <div className="space-y-3 animate-fade-in">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Dismissal reason <span className="text-red-500">*</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DISMISSAL_REASONS.map((r) => (
                  <button
                    key={r.value}
                    onClick={() => setDismissReason(r.value)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all duration-200",
                      dismissReason === r.value
                        ? "border-red-500/30 bg-red-500/10 text-red-400"
                        : "border-border text-muted-foreground hover:border-muted-foreground"
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <div>
                <textarea
                  value={dismissComment}
                  onChange={(e) => setDismissComment(e.target.value)}
                  rows={2}
                  className="input-field w-full resize-none"
                  placeholder="Describe why it is being dismissed... *"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDismiss}
                  disabled={!dismissReason || !dismissComment.trim()}
                  className="px-4 py-2 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm font-semibold hover:bg-red-500/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  Confirm Dismiss
                </button>
                <button
                  onClick={() => {
                    setDismissOpen(false);
                    setDismissReason("");
                    setDismissComment("");
                  }}
                  className="px-4 py-2 rounded-lg border border-border text-muted-foreground text-sm hover:bg-accent/50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TriageToolbar({ store }: { store: ReturnType<typeof import("@/hooks/use-triage-queue").useTriageQueue>["store"] }) {
  const remaining = store.queue.length;
  const position = remaining > 0 ? store.currentIndex + 1 : 0;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Severity pills */}
      <div className="flex gap-1.5">
        {(["critical", "high", "medium", "low"] as Severity[]).map((sev) => {
          const active = store.severityFilter.includes(sev);
          const cfg = SEVERITY_CONFIG[sev];
          return (
            <button
              key={sev}
              onClick={() => store.toggleSeverityFilter(sev)}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-200",
                active
                  ? cfg.bgClass
                  : "border-border text-muted-foreground hover:border-muted-foreground/60"
              )}
            >
              <div
                className={cn("w-1.5 h-1.5 rounded-full", active ? "opacity-100" : "opacity-40")}
                style={{
                  backgroundColor: sev === "critical" ? "#ef4444"
                    : sev === "high" ? "#f97316"
                    : sev === "medium" ? "#eab308"
                    : "#3b82f6",
                }}
              />
              {cfg.label}
            </button>
          );
        })}
      </div>

      {/* KEV toggle */}
      <button
        onClick={() => store.toggleKevFirst()}
        className={cn(
          "px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-200",
          store.kevFirst
            ? "border-red-500/30 bg-red-500/10 text-red-400"
            : "border-border text-muted-foreground hover:border-muted-foreground/60"
        )}
      >
        <AlertTriangle className="w-3 h-3 inline mr-1" />
        KEV First
      </button>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Counter */}
      <div className="text-xs text-muted-foreground font-mono">
        {remaining > 0 ? (
          <>
            <span className="text-foreground font-semibold">{position}</span>
            {" of "}
            <span className="text-foreground font-semibold">{remaining}</span>
            {" remaining"}
          </>
        ) : (
          <span>{store.processedCount} reviewed</span>
        )}
      </div>
    </div>
  );
}

function EmptyTab({ icon: Icon, text }: { icon: typeof Info; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="w-10 h-10 rounded-full bg-muted/50 flex items-center justify-center mb-2.5">
        <Icon className="w-5 h-5 text-muted-foreground/40" />
      </div>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
