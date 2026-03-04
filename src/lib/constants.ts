import type { DismissalReason, ReportType, Severity, VulnState } from "./types";

export const SEVERITY_CONFIG: Record<
  Severity,
  { label: string; color: string; bgClass: string; order: number }
> = {
  critical: { label: "Critical", color: "text-red-500", bgClass: "bg-red-500/10 text-red-500 border-red-500/20", order: 0 },
  high: { label: "High", color: "text-orange-500", bgClass: "bg-orange-500/10 text-orange-500 border-orange-500/20", order: 1 },
  medium: { label: "Medium", color: "text-yellow-500", bgClass: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20", order: 2 },
  low: { label: "Low", color: "text-blue-500", bgClass: "bg-blue-500/10 text-blue-500 border-blue-500/20", order: 3 },
  info: { label: "Info", color: "text-slate-400", bgClass: "bg-slate-500/10 text-slate-400 border-slate-500/20", order: 4 },
  unknown: { label: "Unknown", color: "text-slate-500", bgClass: "bg-slate-500/10 text-slate-500 border-slate-500/20", order: 5 },
};

export const STATE_CONFIG: Record<
  VulnState,
  { label: string; color: string; bgClass: string }
> = {
  detected: { label: "Detected", color: "text-orange-500", bgClass: "bg-orange-500/10 text-orange-500 border-orange-500/20" },
  confirmed: { label: "Confirmed", color: "text-red-500", bgClass: "bg-red-500/10 text-red-500 border-red-500/20" },
  dismissed: { label: "Dismissed", color: "text-slate-400", bgClass: "bg-slate-500/10 text-slate-400 border-slate-500/20" },
  resolved: { label: "Resolved", color: "text-green-500", bgClass: "bg-green-500/10 text-green-500 border-green-500/20" },
};

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  sast: "SAST",
  secret_detection: "Secret",
  dependency_scanning: "Dep.Scan",
  container_scanning: "Container",
  dast: "DAST",
  other: "Other",
};

export const DISMISSAL_REASONS: { value: DismissalReason; label: string }[] = [
  { value: "FALSE_POSITIVE", label: "False Positive" },
  { value: "ACCEPTABLE_RISK", label: "Acceptable Risk" },
  { value: "MITIGATING_CONTROL", label: "Mitigating Control" },
  { value: "USED_IN_TESTS", label: "Used in Tests" },
  { value: "NOT_APPLICABLE", label: "Not Applicable" },
];

export const SEVERITY_COLORS: Record<Severity, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#3b82f6",
  info: "#64748b",
  unknown: "#475569",
};
