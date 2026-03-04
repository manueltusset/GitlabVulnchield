import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { useQueryClient } from "@tanstack/react-query";
import type { SyncStatus } from "@/lib/types";
import { api } from "@/lib/tauri";

export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    // Busca status inicial
    api.getSyncStatus().then(setStatus).catch(() => {});

    // Escuta eventos de progresso
    const unlistenPromise = listen<SyncStatus>("sync-progress", (event) => {
      setStatus(event.payload);

      if (event.payload.phase === "completed") {
        queryClient.invalidateQueries({ queryKey: ["vulnerabilities"] });
        queryClient.invalidateQueries({ queryKey: ["stats"] });
        queryClient.invalidateQueries({ queryKey: ["projects"] });
      }
    });

    return () => {
      unlistenPromise.then((fn) => fn());
    };
  }, [queryClient]);

  return status;
}
