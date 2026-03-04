import { Shield, AlertTriangle, TrendingUp, Crosshair } from "lucide-react";
import { useStats } from "@/hooks/use-stats";
import { SEVERITY_COLORS, SEVERITY_CONFIG, STATE_CONFIG } from "@/lib/constants";
import type { Severity, VulnState } from "@/lib/types";

const REPORT_TYPE_COLORS: Record<string, string> = {
  sast: "#3b82f6",
  secret_detection: "#8b5cf6",
  dependency_scanning: "#f97316",
  container_scanning: "#14b8a6",
  dast: "#eab308",
  cluster_image_scanning: "#06b6d4",
  coverage_fuzzing: "#ec4899",
  api_fuzzing: "#a855f7",
  other: "#64748b",
};

const REPORT_TYPE_DISPLAY: Record<string, string> = {
  sast: "SAST",
  secret_detection: "Secret Detection",
  dependency_scanning: "Dep. Scanning",
  container_scanning: "Container Scan",
  dast: "DAST",
  cluster_image_scanning: "Cluster Image",
  coverage_fuzzing: "Coverage Fuzz",
  api_fuzzing: "API Fuzzing",
  other: "Other",
};

export default function DashboardPage() {
  const { data: stats, isLoading } = useStats();

  if (isLoading || !stats) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">Dashboard</h1>
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-card border border-border rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-64 bg-card border border-border rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const kpis = [
    {
      label: "Total",
      value: stats.total.toLocaleString(),
      icon: Shield,
      accent: "border-t-primary",
      iconColor: "text-primary",
    },
    {
      label: "Critical",
      value: stats.by_severity.critical.toString(),
      icon: AlertTriangle,
      accent: "border-t-red-500",
      iconColor: "text-red-500",
    },
    {
      label: "New (7 days)",
      value: stats.new_last_7_days.toString(),
      icon: TrendingUp,
      accent: "border-t-yellow-500",
      iconColor: "text-yellow-500",
    },
    {
      label: "KEV",
      value: stats.kev_count.toString(),
      icon: Crosshair,
      accent: "border-t-orange-500",
      iconColor: "text-orange-500",
    },
  ];

  const severities: Severity[] = ["critical", "high", "medium", "low", "info"];
  const severityData = severities.map((s) => ({
    name: s,
    label: SEVERITY_CONFIG[s].label,
    value: stats.by_severity[s],
    color: SEVERITY_COLORS[s],
  }));
  const totalSev = severityData.reduce((a, b) => a + b.value, 0);

  const states: VulnState[] = ["detected", "confirmed", "dismissed", "resolved"];
  const stateData = states.map((s) => ({
    name: STATE_CONFIG[s].label,
    value: stats.by_state[s] ?? 0,
    color: s === "detected" ? "#f97316" : s === "confirmed" ? "#ef4444" : s === "dismissed" ? "#64748b" : "#22c55e",
  }));
  const totalState = stateData.reduce((a, b) => a + b.value, 0);

  const reportData = Object.entries(stats.by_report_type)
    .map(([key, value]) => ({
      key,
      label: REPORT_TYPE_DISPLAY[key] ?? key,
      value: value as number,
      color: REPORT_TYPE_COLORS[key] ?? "#64748b",
    }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);
  const totalReport = reportData.reduce((a, b) => a + b.value, 0);

  const topProjects = Object.entries(stats.by_project)
    .map(([, p]) => ({
      name: p.project_name,
      critical: p.counts.critical,
      high: p.counts.high,
      total: p.counts.critical + p.counts.high + p.counts.medium + p.counts.low,
    }))
    .sort((a, b) => b.critical - a.critical || b.high - a.high)
    .slice(0, 10);
  const maxProjectBar = Math.max(...topProjects.map((p) => p.critical + p.high), 1);

  return (
    <div className="space-y-5 animate-fade-in">
      <h1 className="text-xl font-bold">Dashboard</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`glass border-t-2 ${kpi.accent} rounded-xl px-5 py-4 hover:border-primary/20 transition-all duration-200`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                  {kpi.label}
                </span>
                <Icon className={`w-4 h-4 ${kpi.iconColor}`} />
              </div>
              <div className="text-3xl font-bold font-mono tabular-nums">
                {kpi.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts row 1 - Severity + State */}
      <div className="grid grid-cols-2 gap-4">
        {/* Severity donut */}
        <div className="glass rounded-xl p-6">
          <h3 className="text-sm font-semibold mb-5">Severity Distribution</h3>
          {totalSev > 0 ? (
            <div className="flex items-center gap-8">
              <DonutChart data={severityData} total={totalSev} />
              <div className="flex flex-col gap-3 flex-1">
                {severityData.map((d) => {
                  const pct = totalSev > 0 ? ((d.value / totalSev) * 100).toFixed(1) : "0";
                  return (
                    <div key={d.name} className="flex items-center gap-2.5 text-xs">
                      <div
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: d.color }}
                      />
                      <span className="text-muted-foreground min-w-[56px]">
                        {d.label}
                      </span>
                      <span className="font-semibold font-mono">{d.value}</span>
                      <span className="text-muted-foreground/50 font-mono text-[10px] ml-auto">
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <EmptyChart />
          )}
        </div>

        {/* State distribution */}
        <div className="glass rounded-xl p-6">
          <h3 className="text-sm font-semibold mb-5">State Distribution</h3>
          {totalState > 0 ? (
            <div className="flex flex-col gap-4">
              {stateData.map((d) => {
                const pct = totalState > 0 ? (d.value / totalState) * 100 : 0;
                return (
                  <div key={d.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground font-medium">{d.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold font-mono">{d.value}</span>
                        <span className="text-muted-foreground/50 font-mono text-[10px] min-w-[36px] text-right">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="h-3 rounded-full bg-accent overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: d.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyChart />
          )}
        </div>
      </div>

      {/* Charts row 2 - Scanner Types + Top Projects */}
      <div className="grid grid-cols-2 gap-4">
        {/* Scanner types */}
        <div className="glass rounded-xl p-6">
          <h3 className="text-sm font-semibold mb-5">Scanner Types</h3>
          {reportData.length > 0 ? (
            <div className="flex flex-col gap-4">
              {reportData.map((d) => {
                const pct = totalReport > 0 ? (d.value / totalReport) * 100 : 0;
                return (
                  <div key={d.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: d.color }}
                        />
                        <span className="text-muted-foreground font-medium">{d.label}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold font-mono">{d.value}</span>
                        <span className="text-muted-foreground/50 font-mono text-[10px] min-w-[36px] text-right">
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    <div className="h-3 rounded-full bg-accent overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: d.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyChart />
          )}
        </div>

        {/* Top projects */}
        <div className="glass rounded-xl p-6">
          <h3 className="text-sm font-semibold mb-5">Top Critical Projects</h3>
          {topProjects.length > 0 ? (
            <div className="flex flex-col gap-3">
              {topProjects.map((p) => (
                <div key={p.name} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground min-w-[120px] text-right truncate font-mono">
                    {p.name}
                  </span>
                  <div className="flex-1 h-4 bg-accent rounded-md overflow-hidden flex">
                    <div
                      className="h-full bg-red-500/80"
                      style={{ width: `${(p.critical / maxProjectBar) * 100}%` }}
                    />
                    <div
                      className="h-full bg-orange-500/60"
                      style={{ width: `${(p.high / maxProjectBar) * 100}%` }}
                    />
                  </div>
                  <div className="text-[11px] font-mono min-w-[50px] text-right">
                    <span className="text-red-500 font-semibold">{p.critical}</span>
                    <span className="text-muted-foreground/40"> / </span>
                    <span className="text-orange-500">{p.high}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyChart />
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="text-xs text-muted-foreground text-center py-8">
      No data available
    </div>
  );
}

function DonutChart({
  data,
  total,
}: {
  data: { name: string; value: number; color: string }[];
  total: number;
}) {
  const size = 160;
  const cx = 80;
  const cy = 80;
  const r = 58;
  const sw = 14;
  const circ = 2 * Math.PI * r;
  const gap = 2;

  const segments: { color: string; dash: number; offset: number }[] = [];
  let cumLen = 0;
  for (const d of data) {
    if (d.value <= 0 || total <= 0) continue;
    const len = (d.value / total) * circ;
    const dash = Math.max(len - gap, 0);
    segments.push({ color: d.color, dash, offset: -cumLen });
    cumLen += len;
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="hsl(var(--border))"
        strokeWidth={sw}
      />
      {segments.map((seg, i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={seg.color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeDasharray={`${seg.dash} ${circ - seg.dash}`}
          strokeDashoffset={seg.offset}
          transform={`rotate(-90 ${cx} ${cy})`}
          className="transition-all duration-500"
        />
      ))}
      <text
        x={cx}
        y={cy - 4}
        textAnchor="middle"
        fill="currentColor"
        fontSize="24"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
      >
        {total}
      </text>
      <text
        x={cx}
        y={cy + 14}
        textAnchor="middle"
        fill="hsl(var(--muted-foreground))"
        fontSize="10"
      >
        total
      </text>
    </svg>
  );
}
