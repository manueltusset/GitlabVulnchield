import { create } from "zustand";
import type { Severity, VulnSummary } from "@/lib/types";

interface TriageState {
  queue: VulnSummary[];
  currentIndex: number;
  kevFirst: boolean;
  severityFilter: Severity[];
  processedCount: number;
  totalInitial: number;

  setQueue: (items: VulnSummary[]) => void;
  next: () => void;
  previous: () => void;
  markProcessed: () => void;
  toggleKevFirst: () => void;
  toggleSeverityFilter: (s: Severity) => void;
  reset: () => void;
}

export const useTriageStore = create<TriageState>((set) => ({
  queue: [],
  currentIndex: 0,
  kevFirst: false,
  severityFilter: [],
  processedCount: 0,
  totalInitial: 0,

  setQueue: (items) =>
    set({ queue: items, currentIndex: 0, totalInitial: items.length }),

  next: () =>
    set((s) => ({
      currentIndex: Math.min(s.currentIndex + 1, s.queue.length - 1),
    })),

  previous: () =>
    set((s) => ({
      currentIndex: Math.max(s.currentIndex - 1, 0),
    })),

  markProcessed: () =>
    set((s) => {
      const next = [...s.queue];
      next.splice(s.currentIndex, 1);
      return {
        queue: next,
        currentIndex: Math.min(s.currentIndex, next.length - 1),
        processedCount: s.processedCount + 1,
      };
    }),

  toggleKevFirst: () => set((s) => ({ kevFirst: !s.kevFirst })),

  toggleSeverityFilter: (severity) =>
    set((s) => {
      const current = s.severityFilter;
      const next = current.includes(severity)
        ? current.filter((x) => x !== severity)
        : [...current, severity];
      return { severityFilter: next };
    }),

  reset: () =>
    set({
      queue: [],
      currentIndex: 0,
      processedCount: 0,
      totalInitial: 0,
    }),
}));
