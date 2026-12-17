import { createBrowserRouter, Link, RouterProvider } from "react-router";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState } from "@/components/ui";
import ComparisonStudioPage from "@/pages/ComparisonStudioPage";
import HomePage from "@/pages/HomePage";
import DashboardPage, { RecentComparisonsPage } from "@/pages/DashboardPage";
import ProjectWorkspacePage from "@/pages/ProjectWorkspacePage";
import SettingsPage from "@/pages/SettingsPage";

function NotFound() {
  return (
    <EmptyState
      className="mt-24"
      title="Page not found"
      description="That page doesn't exist."
      action={
        <Link to="/projects" className="text-sm text-accent hover:underline">
          Back to projects
        </Link>
      }
    />
  );
}

const router = createBrowserRouter([
  { path: "/", element: <HomePage /> },
  {
    element: <AppShell />,
    children: [
      { path: "/projects", element: <DashboardPage /> },
      { path: "/comparisons", element: <RecentComparisonsPage /> },
      { path: "/projects/:projectId", element: <ProjectWorkspacePage /> },
      { path: "/projects/:projectId/compare/:comparisonId", element: <ComparisonStudioPage /> },
      { path: "/settings", element: <SettingsPage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
