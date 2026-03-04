import { Outlet } from "react-router";
import { Sidebar } from "./sidebar";
import { WindowTitleBar } from "./window-titlebar";

export function AppLayout() {
  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden relative">
      {/* Orbs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-20 -left-20 w-[500px] h-[500px] rounded-full blur-[100px] animate-orb"
          style={{ background: "var(--orb-1)" }}
        />
        <div
          className="absolute -bottom-16 -right-16 w-[400px] h-[400px] rounded-full blur-[120px] animate-orb"
          style={{ background: "var(--orb-2)", animationDelay: "8s" }}
        />
        <div
          className="absolute top-1/2 left-1/3 w-[300px] h-[300px] rounded-full blur-[100px] animate-orb"
          style={{ background: "var(--orb-3)", animationDelay: "16s" }}
        />
      </div>

      <WindowTitleBar />

      <div className="flex flex-1 px-2.5 pb-2.5 pt-1 gap-2.5 min-h-0 relative z-10 text-foreground">
        <Sidebar />
        <main className="flex-1 min-w-0 min-h-0 island flex flex-col">
          <div className="flex-1 overflow-auto">
            <div className="max-w-[1400px] mx-auto px-8 py-6">
              <Outlet />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
