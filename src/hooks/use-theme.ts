import { create } from "zustand";

type Theme = "dark" | "light";

const STORAGE_KEY = "vulnshield-theme";

function getInitialTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // SSR ou localStorage indisponivel
  }
  return "dark";
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Silencioso
  }
}

interface ThemeState {
  theme: Theme;
  toggle: () => void;
}

// Aplica tema inicial antes do primeiro render
applyTheme(getInitialTheme());

export const useTheme = create<ThemeState>((set) => ({
  theme: getInitialTheme(),
  toggle: () =>
    set((state) => {
      const next: Theme = state.theme === "dark" ? "light" : "dark";
      applyTheme(next);
      return { theme: next };
    }),
}));
