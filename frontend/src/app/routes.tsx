import { defineRoutes, useNavigate } from "@solidjs/router";
import PlaceholderPage from "./pages/PlaceholderPage";

// "/" has no page of its own: send it to the dashboard without a history entry
function RedirectHome() {
  useNavigate()("/dashboard", { replace: true });
  return null;
}

/**
 * The app's route tree. Phase 2 swaps the Team and Settings placeholders for
 * each slice's page (exported from its index), phase 3 does the same for
 * Projects. Dashboard and Reports stay placeholders until they get content.
 */
export const appRoutes = defineRoutes([
  { path: "/", component: RedirectHome },
  { path: "/dashboard", component: () => <PlaceholderPage title="Dashboard" /> },
  { path: "/projects", component: () => <PlaceholderPage title="Projects" /> },
  { path: "/team", component: () => <PlaceholderPage title="Team" /> },
  { path: "/reports", component: () => <PlaceholderPage title="Reports" /> },
  { path: "/settings", component: () => <PlaceholderPage title="Settings" /> },
  {
    path: "*404",
    component: () => (
      <PlaceholderPage title="Page not found">There's nothing at this address.</PlaceholderPage>
    ),
  },
]);
