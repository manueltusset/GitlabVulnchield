import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/tauri";
import { useTriageStore } from "@/stores/triage-store";
import type { ActionPayload, DismissalReason } from "@/lib/types";

export function useTriageQueue() {
  const store = useTriageStore();
  const queryClient = useQueryClient();

  // Busca vulns "detected" ordenadas por severidade (critical first)
  const listQuery = useQuery({
    queryKey: ["triage-queue", store.severityFilter, store.kevFirst],
    queryFn: () =>
      api.listVulnerabilities({
        states: ["detected"],
        severities: store.severityFilter.length > 0 ? store.severityFilter : undefined,
        sort_by: "severity",
        sort_order: "asc",
        page: 1,
        page_size: 500,
      }),
    staleTime: 60_000,
  });

  // Popula store quando dados chegam
  useEffect(() => {
    if (listQuery.data) {
      let items = listQuery.data.items;
      if (store.kevFirst) {
        items = [...items.filter((v) => v.kev), ...items.filter((v) => !v.kev)];
      }
      store.setQueue(items);
    }
  }, [listQuery.data, store.kevFirst]);

  // Busca VulnDetail para a vuln atual
  const currentVuln = store.queue[store.currentIndex];
  const detailQuery = useQuery({
    queryKey: ["vuln-detail", currentVuln?.gitlab_id],
    queryFn: () => api.getVulnerabilityDetail(currentVuln!.gitlab_id),
    enabled: !!currentVuln,
    staleTime: 5 * 60_000,
  });

  const executeAction = async (
    action: "Confirm" | "Dismiss" | "Resolve" | "Revert",
    comment?: string,
    reason?: DismissalReason
  ) => {
    if (!currentVuln) return;
    const payload: ActionPayload = {
      gitlab_id: currentVuln.gitlab_id,
      comment: comment || undefined,
      dismissal_reason: reason,
    };

    try {
      switch (action) {
        case "Confirm":
          await api.confirmVulnerability(payload);
          break;
        case "Dismiss":
          await api.dismissVulnerability(payload);
          break;
        case "Resolve":
          await api.resolveVulnerability(payload);
          break;
        case "Revert":
          await api.revertVulnerability(payload);
          break;
      }
      queryClient.invalidateQueries({ queryKey: ["vulnerabilities"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      store.markProcessed();
    } catch (e) {
      console.error("Triage action failed:", e);
    }
  };

  return {
    currentVuln,
    detail: detailQuery.data,
    detailLoading: detailQuery.isLoading,
    listLoading: listQuery.isLoading,
    executeAction,
    store,
  };
}
