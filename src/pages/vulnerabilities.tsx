import { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  AlertTriangle,
  GitBranch,
  Ticket,
} from "lucide-react";
import { useVulnerabilities } from "@/hooks/use-vulnerabilities";
import { useFilterStore } from "@/stores/filter-store";
import { api } from "@/lib/tauri";
import { SEVERITY_CONFIG, STATE_CONFIG, REPORT_TYPE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ReportType, Severity, VulnState, VulnSummary } from "@/lib/types";

export default function VulnerabilitiesPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useVulnerabilities();
  const { filters, setSearch, toggleSeverity, toggleState, toggleReportType, setProjectIds, setPage, resetFilters } =
    useFilterStore();
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const { data: projects } = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.listProjects(),
    staleTime: 60_000,
  });

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === items.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(items.map((v) => v.id)));
    }
  };

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.total_pages ?? 0;
  const page = filters.page ?? 1;
  const pageSize = filters.page_size ?? 50;

  const hasActiveFilters =
    (filters.severities?.length ?? 0) > 0 ||
    (filters.states?.length ?? 0) > 0 ||
    (filters.report_types?.length ?? 0) > 0 ||
    (filters.project_ids?.length ?? 0) > 0 ||
    (filters.search?.length ?? 0) > 0;

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Vulnerabilities</h1>
        <span className="text-xs text-muted-foreground font-mono">
          {total.toLocaleString()} results
        </span>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap gap-2.5 items-center">
        {/* Busca */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            value={filters.search ?? ""}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, CVE, file..."
            className="input-field w-full pl-9"
          />
        </div>

        {/* Severidade pills */}
        <div className="flex gap-1.5">
          {(["critical", "high", "medium", "low"] as Severity[]).map((sev) => {
            const active = filters.severities?.includes(sev);
            const cfg = SEVERITY_CONFIG[sev];
            return (
              <button
                key={sev}
                onClick={() => toggleSeverity(sev)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-200",
                  active
                    ? cfg.bgClass
                    : "border-border text-muted-foreground hover:border-muted-foreground/60"
                )}
              >
                <div
                  className={cn(
                    "w-1.5 h-1.5 rounded-full transition-colors",
                    active ? "opacity-100" : "opacity-40"
                  )}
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

        {/* Separador visual */}
        <div className="w-px h-5 bg-border" />

        {/* State pills */}
        <div className="flex gap-1.5">
          {(["detected", "confirmed", "dismissed", "resolved"] as VulnState[]).map((st) => {
            const active = filters.states?.includes(st);
            const cfg = STATE_CONFIG[st];
            return (
              <button
                key={st}
                onClick={() => toggleState(st)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-200",
                  active
                    ? cfg.bgClass
                    : "border-border text-muted-foreground hover:border-muted-foreground/60"
                )}
              >
                {cfg.label}
              </button>
            );
          })}
        </div>

        {/* Separador visual */}
        <div className="w-px h-5 bg-border" />

        {/* Report type pills */}
        <div className="flex gap-1.5">
          {(
            ["sast", "secret_detection", "dependency_scanning", "container_scanning"] as ReportType[]
          ).map((rt) => {
            const active = filters.report_types?.includes(rt);
            return (
              <button
                key={rt}
                onClick={() => toggleReportType(rt)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-200",
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:border-muted-foreground/60"
                )}
              >
                {REPORT_TYPE_LABELS[rt]}
              </button>
            );
          })}
        </div>

        {/* Project select */}
        {projects && projects.length > 0 && (
          <select
            value={filters.project_ids?.[0] ?? ""}
            onChange={(e) => {
              const val = e.target.value;
              setProjectIds(val ? [Number(val)] : []);
            }}
            className={cn(
              "input-field text-xs py-1.5 pr-8 min-w-[140px]",
              (filters.project_ids?.length ?? 0) > 0 && "border-primary/30 text-primary"
            )}
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}

        {/* Limpar filtros */}
        {hasActiveFilters && (
          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
          >
            <X className="w-3 h-3" />
            Clear
          </button>
        )}
      </div>

      {/* Tabela */}
      <div className="glass rounded-xl">
        {/* Header */}
        <div className="grid grid-cols-[36px_72px_68px_1fr_80px_120px_140px_52px_52px_44px] gap-0 px-3 py-2.5 bg-secondary/50 border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
          <span className="flex items-center justify-center">
            <button
              onClick={toggleAll}
              className="w-4 h-4 rounded border-[1.5px] border-muted-foreground/40 flex items-center justify-center hover:border-muted-foreground transition-colors"
            >
              {selected.size > 0 && selected.size === items.length && (
                <span className="text-primary text-[10px] font-bold">&#10003;</span>
              )}
              {selected.size > 0 && selected.size < items.length && (
                <span className="text-primary text-[9px] font-bold">&mdash;</span>
              )}
            </button>
          </span>
          <span>Sev</span>
          <span>State</span>
          <span>Title</span>
          <span>Scanner</span>
          <span>Project</span>
          <span>File</span>
          <span>EPSS</span>
          <span>Age</span>
          <span />
        </div>

        {/* Loading */}
        {isLoading && (
          <div className="py-16 text-center text-sm text-muted-foreground">
            <div className="inline-block w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin mb-2" />
            <div>Loading...</div>
          </div>
        )}

        {/* Empty */}
        {!isLoading && items.length === 0 && (
          <div className="py-16 text-center text-sm text-muted-foreground">
            <AlertTriangle className="w-5 h-5 mx-auto mb-2 opacity-40" />
            No vulnerabilities found
          </div>
        )}

        {/* Rows */}
        {items.map((v) => (
          <VulnRow
            key={v.id}
            vuln={v}
            isSelected={selected.has(v.id)}
            onSelect={() => toggleSelect(v.id)}
            onClick={() => navigate(`/vulnerabilities/${extractNumericId(v.gitlab_id)}`)}
          />
        ))}
      </div>

      {/* Paginacao */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="font-mono">
            {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, total)}{" "}
            <span className="text-muted-foreground/60">de {total}</span>
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
              className="p-1.5 rounded-lg border border-border disabled:opacity-20 hover:bg-accent/50 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {generatePageNumbers(page, totalPages).map((p, i) =>
              p === null ? (
                <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground/40">
                  ...
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={cn(
                    "min-w-[28px] h-7 rounded-lg text-xs font-mono font-semibold transition-colors",
                    p === page
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-accent/50"
                  )}
                >
                  {p}
                </button>
              )
            )}
            <button
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages}
              className="p-1.5 rounded-lg border border-border disabled:opacity-20 hover:bg-accent/50 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Bulk actions bar */}
      {selected.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-card/90 backdrop-blur-xl border border-primary/20 rounded-xl px-5 py-3 flex items-center gap-4 shadow-glow-md z-50 animate-slide-up">
          <div className="flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold font-mono">
              {selected.size}
            </span>
            <span className="text-xs text-muted-foreground">selected</span>
          </div>
          <div className="w-px h-5 bg-border" />
          {(["Confirm", "Dismiss", "Resolve"] as const).map((action) => (
            <button
              key={action}
              onClick={() => setSelected(new Set())}
              className={cn(
                "px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-all duration-200",
                action === "Confirm" &&
                  "border-primary/30 bg-primary/10 text-primary hover:bg-primary/20",
                action === "Dismiss" &&
                  "border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20",
                action === "Resolve" &&
                  "border-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20"
              )}
            >
              {action === "Confirm"
                ? "Confirm"
                : action === "Dismiss"
                  ? "Dismiss"
                  : "Resolve"}
            </button>
          ))}
          <button
            onClick={() => setSelected(new Set())}
            className="p-1.5 rounded-lg hover:bg-accent/50 text-muted-foreground transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

function VulnRow({
  vuln,
  isSelected,
  onSelect,
  onClick,
}: {
  vuln: VulnSummary;
  isSelected: boolean;
  onSelect: () => void;
  onClick: () => void;
}) {
  const sevCfg = SEVERITY_CONFIG[vuln.severity];
  const stateCfg = STATE_CONFIG[vuln.state];
  const age = Math.floor((Date.now() / 1000 - vuln.detected_at) / 86400);

  return (
    <div
      onClick={onClick}
      className={cn(
        "group relative grid grid-cols-[36px_72px_68px_1fr_80px_120px_140px_52px_52px_44px] gap-0 px-3 py-2.5 border-b border-border/60 text-xs cursor-pointer items-center transition-all duration-150",
        isSelected
          ? "bg-primary/5 border-l-2 border-l-primary"
          : "hover:bg-accent/30 border-l-2 border-l-transparent hover:border-l-primary/40"
      )}
    >
      <span
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        className="cursor-pointer flex items-center justify-center"
      >
        <div
          className={cn(
            "w-4 h-4 rounded border-[1.5px] flex items-center justify-center transition-colors",
            isSelected
              ? "border-primary bg-primary"
              : "border-muted-foreground/40 group-hover:border-muted-foreground"
          )}
        >
          {isSelected && (
            <span className="text-primary-foreground text-[10px] font-bold">
              &#10003;
            </span>
          )}
        </div>
      </span>

      {/* Severity pill */}
      <span>
        <span
          className={cn(
            "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide border",
            sevCfg.bgClass
          )}
        >
          {sevCfg.label}
        </span>
      </span>

      {/* State */}
      <span className={cn("text-[10px] font-semibold", stateCfg.color)}>
        {stateCfg.label}
      </span>

      {/* Titulo */}
      <div className="font-medium truncate pr-3 group-hover:text-foreground transition-colors">
        {vuln.kev && (
          <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-red-500/15 text-red-500 text-[9px] font-bold mr-1.5 align-text-bottom">
            K
          </span>
        )}
        {vuln.title}
      </div>

      {/* Scanner */}
      <span className="text-muted-foreground text-[11px]">
        {REPORT_TYPE_LABELS[vuln.report_type] ?? vuln.report_type}
      </span>

      {/* Projeto */}
      <span className="text-muted-foreground truncate text-[11px]">
        {vuln.project_name}
      </span>

      {/* Arquivo */}
      <span className="text-muted-foreground/60 text-[10px] truncate font-mono">
        {vuln.location_file}
        {vuln.location_line ? `:${vuln.location_line}` : ""}
      </span>

      {/* EPSS */}
      <span
        className={cn(
          "font-semibold font-mono text-[11px]",
          vuln.epss_score && vuln.epss_score > 0.7
            ? "text-red-500"
            : vuln.epss_score && vuln.epss_score > 0.4
              ? "text-orange-500"
              : "text-muted-foreground/60"
        )}
      >
        {vuln.epss_score?.toFixed(2) ?? "-"}
      </span>

      {/* Idade */}
      <span
        className={cn(
          "font-mono text-[11px]",
          age > 30
            ? "text-red-500 font-semibold"
            : age > 7
              ? "text-muted-foreground"
              : "text-muted-foreground/60"
        )}
      >
        {age}d
      </span>

      {/* Indicadores */}
      <div className="flex items-center gap-1">
        {vuln.has_issue && (
          <span title="Linked issue">
            <Ticket className="w-3 h-3 text-muted-foreground/50" />
          </span>
        )}
        {vuln.has_mr && (
          <span title="Linked MR">
            <GitBranch className="w-3 h-3 text-muted-foreground/50" />
          </span>
        )}
      </div>
    </div>
  );
}

/** Extrai ID numerico de "gid://gitlab/Vulnerability/46107" -> "46107" */
function extractNumericId(gid: string): string {
  const parts = gid.split("/");
  return parts[parts.length - 1] || gid;
}

function generatePageNumbers(
  current: number,
  total: number
): (number | null)[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: (number | null)[] = [1];

  if (current > 3) pages.push(null);

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  if (current < total - 2) pages.push(null);

  pages.push(total);

  return pages;
}
