import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/tauri";
import { useFilterStore } from "@/stores/filter-store";

export function useVulnerabilities() {
  const filters = useFilterStore((s) => s.filters);

  return useQuery({
    queryKey: ["vulnerabilities", filters],
    queryFn: () => api.listVulnerabilities(filters),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
}
