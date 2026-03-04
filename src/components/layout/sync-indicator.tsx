import { RefreshCw, AlertTriangle } from "lucide-react";
import { useSyncStatus } from "@/hooks/use-sync-status";
import { api } from "@/lib/tauri";
import { cn } from "@/lib/utils";

export function SyncIndicator() {
  const status = useSyncStatus();

  if (!status) return null;

  const isActive =
    status.phase === "full_sync" || status.phase === "incremental_sync";
  const isError = status.phase === "error";
  const isRetrying = isActive && status.retry_attempt != null;
  const hasFailedGroups =
    !isActive && !isError && status.failed_groups.length > 0;

  const lastSync = status.last_full_sync || status.last_incremental_sync;
  const lastSyncText = lastSync ? formatRelativeTime(lastSync) : "never";

  const phaseLabel =
    status.phase === "full_sync" ? "Full sync" : "Incremental sync";

  const handleTriggerSync = () => {
    if (!isActive) {
      api.triggerSync().catch(() => {});
    }
  };

  return (
    <div className="px-3 py-2.5 border-t border-border/30 text-xs text-muted-foreground space-y-1.5">
      {/* Header: status + botao sync */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0">
          {isActive ? (
            <RefreshCw
              className={cn(
                "w-3 h-3 flex-shrink-0 animate-spin",
                isRetrying ? "text-amber-500" : "text-blue-500"
              )}
            />
          ) : isError ? (
            <div className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
          ) : hasFailedGroups ? (
            <AlertTriangle className="w-3 h-3 text-amber-500 flex-shrink-0" />
          ) : (
            <div className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
          )}

          {isActive && (
            <span className="truncate">
              {isRetrying ? (
                <span className="text-amber-500">
                  Retrying ({status.retry_attempt}/{status.retry_max})...
                </span>
              ) : (
                <span>
                  {phaseLabel}{" "}
                  <span className="font-mono">
                    {status.fetched.toLocaleString()}
                  </span>{" "}
                  vulns
                </span>
              )}
            </span>
          )}

          {isError && (
            <span className="text-red-400 truncate">
              {status.error_message
                ? status.error_message.length > 40
                  ? status.error_message.slice(0, 40) + "..."
                  : status.error_message
                : "Sync error"}
            </span>
          )}

          {!isActive && !isError && (
            <span>
              <span className="font-mono">
                {status.total_in_store.toLocaleString()}
              </span>{" "}
              vulns
            </span>
          )}
        </div>

        {/* Botao sync manual */}
        {!isActive && (
          <button
            onClick={handleTriggerSync}
            className="p-1 rounded hover:bg-muted/50 transition-colors flex-shrink-0"
            title="Sync now"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Barra de progresso durante sync */}
      {isActive && (
        <div className="space-y-1">
          <div className="h-1 rounded-full bg-muted/50 overflow-hidden">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500",
                isRetrying
                  ? "bg-amber-500/70 animate-pulse"
                  : "bg-blue-500/70"
              )}
              style={{
                width: status.total_groups > 0
                  ? `${(status.current_group_index / status.total_groups) * 100}%`
                  : "30%",
              }}
            />
          </div>
          {status.current_group && (
            <div className="text-[10px] text-muted-foreground/60 truncate">
              {status.current_group_index}/{status.total_groups}{" "}
              {status.current_group}
            </div>
          )}
        </div>
      )}

      {/* Aviso de grupos com falha */}
      {hasFailedGroups && (
        <div className="text-[10px] text-amber-500/80 truncate">
          {status.failed_groups.length} group(s) failed
        </div>
      )}

      {/* Rodape: ultima sync */}
      {!isActive && (
        <div className="text-[10px] text-muted-foreground/50">
          Last sync: {lastSyncText}
        </div>
      )}
    </div>
  );
}

function formatRelativeTime(timestamp: number): string {
  const now = Date.now() / 1000;
  const diff = now - timestamp;

  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
