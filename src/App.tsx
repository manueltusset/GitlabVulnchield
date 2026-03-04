import { createHashRouter, RouterProvider } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import DashboardPage from "@/pages/dashboard";
import VulnerabilitiesPage from "@/pages/vulnerabilities";
import VulnerabilityDetailPage from "@/pages/vulnerability-detail";
import ProjectsPage from "@/pages/projects";
import TriagePage from "@/pages/triage";
import SyncPage from "@/pages/sync";
import SettingsPage from "@/pages/settings";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const router = createHashRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "vulnerabilities", element: <VulnerabilitiesPage /> },
      { path: "vulnerabilities/:id", element: <VulnerabilityDetailPage /> },
      { path: "projects", element: <ProjectsPage /> },
      { path: "triage", element: <TriagePage /> },
      { path: "sync", element: <SyncPage /> },
      { path: "settings", element: <SettingsPage /> },
    ],
  },
]);

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
