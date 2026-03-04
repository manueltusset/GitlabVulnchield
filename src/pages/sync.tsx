import {
  RefreshCw,
  Check,
  X,
  Clock,
  AlertTriangle,
  Loader2,
  Database,
  Timer,
} from "lucide-react";
import { useSyncStatus } from "@/hooks/use-sync-status";
import { api } from "@/lib/tauri";
import { cn } from "@/lib/utils";
import type { GroupSyncInfo } from "@/lib/types";

export default function SyncPage() {
  const status = useSyncStatus();

  if (!status) {
    return (
      <div className="space-y-4 animate-fade-in">
        <h1 className="text-xl font-bold">Synchronization</h1>
        <div className="h-32 glass rounded-xl animate-pulse" />
      </div>
    );
  }

  const isActive =
    status.phase === "full_sync" || status.phase === "incremental_sync";
  const isError = status.phase === "error";
  const isCompleted = status.phase === "completed";
  const isIdle = status.phase === "idle";

  const groupProgress =
    status.total_groups > 0
      ? (status.current_group_index / status.total_groups) * 100
      : 0;

  const completedGroups = status.groups.filter(
    (g) => g.status === "completed"
  ).length;
  const failedGroups = status.groups.filter(
    (g) => g.status === "failed"
  ).length;

  const elapsed = status.started_at
    ? Math.floor(Date.now() / 1000 - status.started_at)
    : 0;

  const handleTriggerSync = () => {
    if (!isActive) {
      api.triggerSync().catch(() => {});
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Synchronization</h1>
        <div className="flex items-center gap-3">
          <StatusBadge phase={status.phase} />
          {!isActive && (
            <button
              onClick={handleTriggerSync}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:brightness-110 transition-all shadow-glow-sm hover:shadow-glow-md"
            >
              <RefreshCw className="w-4 h-4" />
              Sync Now
            </button>
          )}
        </div>
      </div>

      {/* Progress panel - visible during active sync */}
      {isActive && (
        <div className="glass rounded-xl p-6 space-y-4">
          {/* Global progress bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground font-medium">
                Group{" "}
                <span className="text-foreground font-bold font-mono">
                  {status.current_group_index}
                </span>{" "}
                of{" "}
                <span className="text-foreground font-bold font-mono">
                  {status.total_groups}
                </span>
              </span>
              <span className="text-muted-foreground font-mono text-xs">
                {groupProgress.toFixed(0)}%
              </span>
            </div>
            <div className="h-3 rounded-full bg-accent overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-700 relative overflow-hidden",
                  status.retry_attempt != null
                    ? "bg-amber-500"
                    : "bg-primary"
                )}
                style={{ width: `${Math.max(groupProgress, 2)}%` }}
              >
                <div className="absolute inset-0 animate-shimmer" />
              </div>
            </div>
          </div>

          {/* Stats row */}
          <div className="flex items-center gap-6 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" />
              <span className="font-mono font-semibold text-foreground">
                {status.fetched.toLocaleString()}
              </span>{" "}
              vulns fetched
            </span>
            <span className="flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5" />
              {formatElapsed(elapsed)}
            </span>
            {status.current_group && (
              <span className="flex items-center gap-1.5 truncate">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                <span className="truncate font-mono">
                  {status.current_group}
                </span>
              </span>
            )}
          </div>

          {/* Retry indicator */}
          {status.retry_attempt != null && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 animate-pulse-glow">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="text-xs text-amber-500 font-semibold">
                Retrying ({status.retry_attempt}/{status.retry_max})...
              </span>
            </div>
          )}
        </div>
      )}

      {/* Info panel - when idle/completed */}
      {!isActive && (
        <div className="grid grid-cols-4 gap-4">
          <InfoCard
            label="Last Full Sync"
            value={
              status.last_full_sync
                ? formatTimestamp(status.last_full_sync)
                : "Never"
            }
            icon={Clock}
          />
          <InfoCard
            label="Last Incremental"
            value={
              status.last_incremental_sync
                ? formatTimestamp(status.last_incremental_sync)
                : "Never"
            }
            icon={RefreshCw}
          />
          <InfoCard
            label="Total Stored"
            value={status.total_in_store.toLocaleString()}
            icon={Database}
          />
          <InfoCard
            label="Failed Groups"
            value={status.failed_groups.length.toString()}
            icon={AlertTriangle}
            highlight={status.failed_groups.length > 0}
          />
        </div>
      )}

      {/* Error banner */}
      {isError && status.error_message && (
        <div className="glass rounded-xl p-4 border-l-4 border-l-red-500">
          <div className="flex items-start gap-3">
            <X className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-red-500 mb-1">
                Sync Error
              </div>
              <div className="text-xs text-muted-foreground font-mono">
                {status.error_message}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Group list */}
      {status.groups.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              Groups{" "}
              <span className="text-muted-foreground font-mono font-normal">
                ({completedGroups}/{status.groups.length}
                {failedGroups > 0 && (
                  <span className="text-red-500">
                    {" "}
                    {failedGroups} failed
                  </span>
                )}
                )
              </span>
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {status.groups.map((group) => (
              <GroupCard key={group.path} group={group} />
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!isActive && status.groups.length === 0 && (isIdle || isCompleted) && (
        <div className="glass rounded-xl p-12 text-center">
          <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <RefreshCw className="w-7 h-7 text-primary" />
          </div>
          <div className="text-base font-semibold mb-1">Ready to sync</div>
          <div className="text-sm text-muted-foreground">
            Click "Sync Now" to start fetching vulnerabilities from GitLab.
          </div>
        </div>
      )}

      {/* Failed groups detail */}
      {!isActive && status.failed_groups.length > 0 && (
        <div className="glass rounded-xl p-5">
          <h3 className="text-sm font-semibold text-red-500 mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Failed Groups
          </h3>
          <div className="space-y-2">
            {status.failed_groups.map((g) => (
              <div
                key={g}
                className="text-xs font-mono text-muted-foreground px-3 py-2 rounded-lg bg-red-500/5 border border-red-500/10"
              >
                {g}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ phase }: { phase: string }) {
  const config: Record<string, { color: string; bg: string; label: string }> = {
    idle: {
      color: "text-muted-foreground",
      bg: "bg-muted/50 border-border",
      label: "Idle",
    },
    full_sync: {
      color: "text-blue-500",
      bg: "bg-blue-500/10 border-blue-500/20",
      label: "Full Sync",
    },
    incremental_sync: {
      color: "text-blue-500",
      bg: "bg-blue-500/10 border-blue-500/20",
      label: "Incremental",
    },
    completed: {
      color: "text-green-500",
      bg: "bg-green-500/10 border-green-500/20",
      label: "Completed",
    },
    error: {
      color: "text-red-500",
      bg: "bg-red-500/10 border-red-500/20",
      label: "Error",
    },
  };
  const cfg = config[phase] ?? config.idle;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border",
        cfg.bg,
        cfg.color
      )}
    >
      {(phase === "full_sync" || phase === "incremental_sync") && (
        <Loader2 className="w-3 h-3 animate-spin" />
      )}
      {phase === "completed" && <Check className="w-3 h-3" />}
      {phase === "error" && <X className="w-3 h-3" />}
      {cfg.label}
    </span>
  );
}

function InfoCard({
  label,
  value,
  icon: Icon,
  highlight,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  highlight?: boolean;
}) {
  return (
    <div className="glass rounded-xl px-5 py-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
          {label}
        </span>
        <Icon className="w-4 h-4 text-muted-foreground/50" />
      </div>
      <div
        className={cn(
          "text-lg font-bold font-mono",
          highlight ? "text-red-500" : ""
        )}
      >
        {value}
      </div>
    </div>
  );
}

function GroupCard({ group }: { group: GroupSyncInfo }) {
  const statusConfig: Record<
    string,
    {
      icon: React.ComponentType<{ className?: string }>;
      color: string;
      borderColor: string;
      label: string;
    }
  > = {
    pending: {
      icon: Clock,
      color: "text-muted-foreground/50",
      borderColor: "",
      label: "Pending",
    },
    syncing: {
      icon: Loader2,
      color: "text-blue-500",
      borderColor: "border-l-blue-500",
      label: "Syncing",
    },
    completed: {
      icon: Check,
      color: "text-green-500",
      borderColor: "border-l-green-500",
      label: "Completed",
    },
    failed: {
      icon: X,
      color: "text-red-500",
      borderColor: "border-l-red-500",
      label: "Failed",
    },
    retrying: {
      icon: AlertTriangle,
      color: "text-amber-500",
      borderColor: "border-l-amber-500",
      label: "Retrying",
    },
  };

  const cfg = statusConfig[group.status] ?? statusConfig.pending;
  const Icon = cfg.icon;
  const isSyncing = group.status === "syncing";
  const isRetrying = group.status === "retrying";
  const isCompleted = group.status === "completed";
  const isFailed = group.status === "failed";
  const isPending = group.status === "pending";

  return (
    <div
      className={cn(
        "glass rounded-xl px-4 py-3 border-l-[3px] transition-all duration-300",
        cfg.borderColor || "border-l-transparent",
        isPending && "opacity-50",
        isRetrying && "animate-pulse-glow"
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "shrink-0",
            isCompleted && "animate-scale-in"
          )}
        >
          <Icon
            className={cn(
              "w-4 h-4",
              cfg.color,
              isSyncing && "animate-spin"
            )}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-mono font-medium truncate">
            {group.path}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className={cn("text-[10px] font-semibold", cfg.color)}>
              {cfg.label}
            </span>
            {group.fetched > 0 && (
              <span className="text-[10px] text-muted-foreground font-mono">
                {group.fetched.toLocaleString()} vulns
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Progress shimmer for syncing groups */}
      {isSyncing && (
        <div className="mt-2 h-1.5 rounded-full bg-accent overflow-hidden">
          <div className="h-full w-full animate-shimmer rounded-full" />
        </div>
      )}

      {/* Error message for failed groups */}
      {isFailed && group.error_message && (
        <div className="mt-2 text-[10px] text-red-400/80 font-mono truncate">
          {group.error_message}
        </div>
      )}
    </div>
  );
}

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  if (min < 60) return `${min}m ${sec}s`;
  const hr = Math.floor(min / 60);
  return `${hr}h ${min % 60}m`;
}

function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const now = Date.now() / 1000;
  const diff = now - timestamp;

  const timeStr = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return timeStr;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  }) + " " + timeStr;
}
