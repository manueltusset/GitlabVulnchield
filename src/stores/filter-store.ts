import { create } from "zustand";
import type { FilterParams, ReportType, Severity, SortField, SortOrder, VulnState } from "@/lib/types";

interface FilterState {
  filters: FilterParams;
  setSearch: (search: string) => void;
  toggleSeverity: (severity: Severity) => void;
  toggleState: (state: VulnState) => void;
  toggleReportType: (type_: ReportType) => void;
  setProjectIds: (ids: number[]) => void;
  setSort: (field: SortField, order: SortOrder) => void;
  setPage: (page: number) => void;
  resetFilters: () => void;
}

const DEFAULT_FILTERS: FilterParams = {
  severities: [],
  states: [],
  report_types: [],
  project_ids: [],
  search: undefined,
  kev_only: false,
  sort_by: "detected_at",
  sort_order: "desc",
  page: 1,
  page_size: 50,
};

function toggleInArray<T>(arr: T[] | undefined, item: T): T[] {
  const current = arr ?? [];
  return current.includes(item)
    ? current.filter((i) => i !== item)
    : [...current, item];
}

export const useFilterStore = create<FilterState>((set) => ({
  filters: { ...DEFAULT_FILTERS },

  setSearch: (search) =>
    set((s) => ({
      filters: { ...s.filters, search: search || undefined, page: 1 },
    })),

  toggleSeverity: (severity) =>
    set((s) => ({
      filters: {
        ...s.filters,
        severities: toggleInArray(s.filters.severities, severity),
        page: 1,
      },
    })),

  toggleState: (state) =>
    set((s) => ({
      filters: {
        ...s.filters,
        states: toggleInArray(s.filters.states, state),
        page: 1,
      },
    })),

  toggleReportType: (type_) =>
    set((s) => ({
      filters: {
        ...s.filters,
        report_types: toggleInArray(s.filters.report_types, type_),
        page: 1,
      },
    })),

  setProjectIds: (ids) =>
    set((s) => ({
      filters: { ...s.filters, project_ids: ids, page: 1 },
    })),

  setSort: (field, order) =>
    set((s) => ({ filters: { ...s.filters, sort_by: field, sort_order: order } })),

  setPage: (page) =>
    set((s) => ({ filters: { ...s.filters, page } })),

  resetFilters: () => set({ filters: { ...DEFAULT_FILTERS } }),
}));
