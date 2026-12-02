import { defineRoutes, useNavigate } from "@solidjs/router";
import { ProjectsPage } from "@/features/projects";
import { SettingsPage } from "@/features/settings";
import { TeamPage } from "@/features/team";
import PlaceholderPage from "./pages/PlaceholderPage";

// "/" has no page of its own: send it to the dashboard without a history entry
function RedirectHome() {
  useNavigate()("/dashboard", { replace: true });
  return null;
}

/**
 * The app's route tree. A slice's route renders the page its index exports.
 * Dashboard and Reports stay placeholders until they get content.
 */
export const appRoutes = defineRoutes([
  { path: "/", component: RedirectHome },
  { path: "/dashboard", component: () => <PlaceholderPage title="Dashboard" /> },
  { path: "/projects", component: ProjectsPage },
  { path: "/team", component: TeamPage },
  { path: "/reports", component: () => <PlaceholderPage title="Reports" /> },
  { path: "/settings", component: SettingsPage },
  {
    path: "*404",
    component: () => (
      <PlaceholderPage title="Page not found">There's nothing at this address.</PlaceholderPage>
    ),
  },
]);
