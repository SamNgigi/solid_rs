import IconDashboard from "~icons/lucide/layout-dashboard";
import IconFolder from "~icons/lucide/folder-kanban";
import IconUsers from "~icons/lucide/users";
import IconChart from "~icons/lucide/chart-column";
import IconSettings from "~icons/lucide/settings";

export type NavLink = { href: string; label: string };
export type SideNavLink = NavLink & { Icon: typeof IconDashboard };
export type SideNavSection = { heading?: string; items: SideNavLink[] };

/** Top bar: inline when the bar is wide, in the overflow menu when narrow. */
export const TOP_LINKS: NavLink[] = [
  { href: "/docs", label: "Docs" },
  { href: "/changelog", label: "Changelog" },
  { href: "/support", label: "Support" },
];

/** Side nav, top to bottom. The last section sticks to the bottom. */
export const SIDE_SECTIONS: SideNavSection[] = [
  {
    heading: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", Icon: IconDashboard },
      { href: "/projects", label: "Projects", Icon: IconFolder },
      { href: "/team", label: "Team", Icon: IconUsers },
      { href: "/reports", label: "Reports", Icon: IconChart },
    ],
  },
  {
    items: [{ href: "/settings", label: "Settings", Icon: IconSettings }],
  },
];
