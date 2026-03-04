import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/tauri";

export function useStats() {
  return useQuery({
    queryKey: ["stats"],
    queryFn: () => api.getStats(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
