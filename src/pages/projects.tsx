import { useState } from "react";
import { useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { Search, FolderGit2, AlertTriangle } from "lucide-react";
import { api } from "@/lib/tauri";
import { useFilterStore } from "@/stores/filter-store";
import type { Severity } from "@/lib/types";

export default function ProjectsPage() {
  const navigate = useNavigate();
  const { setProjectIds, toggleSeverity, resetFilters } = useFilterStore();
  const [search, setSearch] = useState("");

  const goToVulns = (projectId: number, severity?: Severity) => {
    resetFilters();
    setProjectIds([projectId]);
    if (severity) toggleSeverity(severity);
    navigate("/vulnerabilities");
  };

  const { data: projects, isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.listProjects(),
    staleTime: 30_000,
  });

  const filtered = projects?.filter((p) =>
    !search || p.name.toLowerCase().includes(search.toLowerCase())
      || p.full_path.toLowerCase().includes(search.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="space-y-4 animate-fade-in">
        <h1 className="text-xl font-bold">Projects</h1>
        <div className="grid grid-cols-3 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-card border border-border rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Projects</h1>
        <span className="text-xs text-muted-foreground font-mono">
          {filtered?.length ?? 0} projects
        </span>
      </div>

      {/* Busca */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects..."
          className="input-field w-full pl-9"
        />
      </div>

      {(!filtered || filtered.length === 0) && (
        <div className="text-sm text-muted-foreground text-center py-16">
          <AlertTriangle className="w-5 h-5 mx-auto mb-2 opacity-40" />
          {projects?.length === 0
            ? "No projects found. Configure GitLab in settings."
            : "No projects match the search."}
        </div>
      )}

      {/* Grid de cards */}
      <div className="grid grid-cols-3 gap-4">
        {filtered?.map((p) => {
          const total =
            p.counts.critical +
            p.counts.high +
            p.counts.medium +
            p.counts.low +
            p.counts.info;

          return (
            <div
              key={p.id}
              className="glass rounded-xl p-5 glass-hover hover:shadow-glow-sm transition-all duration-200 group"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/15 transition-colors">
                    <FolderGit2 className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{p.name}</div>
                    <div className="text-[10px] text-muted-foreground/60 font-mono truncate">
                      {p.full_path}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => goToVulns(p.id)}
                  className="text-xs text-muted-foreground font-mono shrink-0 ml-2 hover:text-primary transition-colors"
                  title="View all vulnerabilities"
                >
                  {total}
                </button>
              </div>

              {/* Mini bar */}
              {total > 0 && (
                <div className="flex h-2 rounded-full overflow-hidden mb-3 bg-accent">
                  {p.counts.critical > 0 && (
                    <div
                      className="bg-red-500/80 transition-all duration-300"
                      style={{ width: `${(p.counts.critical / total) * 100}%` }}
                    />
                  )}
                  {p.counts.high > 0 && (
                    <div
                      className="bg-orange-500/70 transition-all duration-300"
                      style={{ width: `${(p.counts.high / total) * 100}%` }}
                    />
                  )}
                  {p.counts.medium > 0 && (
                    <div
                      className="bg-yellow-500/60 transition-all duration-300"
                      style={{ width: `${(p.counts.medium / total) * 100}%` }}
                    />
                  )}
                  {p.counts.low > 0 && (
                    <div
                      className="bg-blue-500/50 transition-all duration-300"
                      style={{ width: `${(p.counts.low / total) * 100}%` }}
                    />
                  )}
                </div>
              )}

              {/* Contadores clicaveis */}
              <div className="flex gap-3 text-[11px] text-muted-foreground">
                {([
                  { key: "critical" as Severity, count: p.counts.critical, color: "text-red-500", hoverColor: "hover:text-red-400", label: "Crit" },
                  { key: "high" as Severity, count: p.counts.high, color: "text-orange-500", hoverColor: "hover:text-orange-400", label: "High" },
                  { key: "medium" as Severity, count: p.counts.medium, color: "text-yellow-500", hoverColor: "hover:text-yellow-400", label: "Med" },
                  { key: "low" as Severity, count: p.counts.low, color: "text-blue-500", hoverColor: "hover:text-blue-400", label: "Low" },
                ] as const).map((s) => (
                  <button
                    key={s.key}
                    onClick={() => goToVulns(p.id, s.key)}
                    className={`${s.hoverColor} hover:underline transition-colors`}
                    title={`View ${s.label} vulnerabilities`}
                  >
                    <span className={`${s.color} font-semibold font-mono`}>{s.count}</span>{" "}
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
