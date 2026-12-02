import { settingsNav } from "@/features/settings";
import { teamNav } from "@/features/team";
import type { NavEntry } from "@/shared/config/nav";
import IconDashboard from "~icons/lucide/layout-dashboard";
import IconFolder from "~icons/lucide/folder-kanban";
import IconChart from "~icons/lucide/chart-column";

export type NavLink = { href: string; label: string };
export type SideNavSection = { heading?: string; items: NavEntry[] };

/** Top bar: inline when the bar is wide, in the overflow menu when narrow. */
export const TOP_LINKS: NavLink[] = [
  { href: "/docs", label: "Docs" },
  { href: "/changelog", label: "Changelog" },
  { href: "/support", label: "Support" },
];

/**
 * Side nav, top to bottom. The last section sticks to the bottom. A slice
 * brings its own entry (label and icon); this list only places it. Routes
 * without a slice yet keep their entry here.
 */
export const SIDE_SECTIONS: SideNavSection[] = [
  {
    heading: "Workspace",
    items: [
      { href: "/dashboard", label: "Dashboard", Icon: IconDashboard },
      { href: "/projects", label: "Projects", Icon: IconFolder },
      teamNav,
      { href: "/reports", label: "Reports", Icon: IconChart },
    ],
  },
  {
    items: [settingsNav],
  },
];
