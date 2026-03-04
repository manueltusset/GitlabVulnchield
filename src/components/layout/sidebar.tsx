import { useLocation, useNavigate } from "react-router";
import {
  LayoutDashboard,
  Shield,
  Zap,
  FolderOpen,
  RefreshCw,
  Settings,
  Sun,
  Moon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";
import { SyncIndicator } from "./sync-indicator";
import logoImg from "@/assets/logo.png";

const NAV_ITEMS = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/vulnerabilities", label: "Vulnerabilities", icon: Shield },
  { path: "/triage", label: "Triage Queue", icon: Zap },
  { path: "/projects", label: "Projects", icon: FolderOpen },
  { path: "/sync", label: "Sync", icon: RefreshCw },
  { path: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();

  return (
    <nav className="w-56 island flex flex-col shrink-0">
      {/* Logo */}
      <div className="px-4 py-5 border-b border-border/30">
        <div className="flex items-center gap-2.5">
          <img src={logoImg} alt="VulnChield" className="w-8 h-8" />
          <div>
            <div className="text-sm font-bold tracking-tight">Gitlab VulnChield</div>
            <div className="text-[10px] text-muted-foreground font-mono">
              v0.1.0
            </div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <div className="flex-1 p-2 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.path === "/"
              ? location.pathname === "/"
              : location.pathname.startsWith(item.path);
          const Icon = item.icon;

          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={cn(
                "relative flex items-center gap-2.5 w-full px-3 py-2.5 rounded-lg text-sm transition-all duration-200",
                isActive
                  ? "bg-primary/8 text-foreground font-medium"
                  : "text-muted-foreground hover:bg-accent/30 hover:text-foreground"
              )}
            >
              {/* Barra lateral ativa */}
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r bg-primary" />
              )}
              <Icon
                className={cn(
                  "w-4 h-4 transition-colors",
                  isActive ? "text-primary" : ""
                )}
              />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Theme toggle */}
      <div className="px-3 pb-2">
        <button
          onClick={toggle}
          className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-accent/30 hover:text-foreground transition-all duration-200"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
          {theme === "dark" ? "Light theme" : "Dark theme"}
        </button>
      </div>

      {/* Sync status */}
      <SyncIndicator />
    </nav>
  );
}
