import type { NavEntry } from "@/shared/config/nav";
import IconFolderKanban from "~icons/lucide/folder-kanban";

/** Projects' side-nav link; app/ places it. The path matches app/routes.tsx. */
export const projectsNav: NavEntry = {
  href: "/projects",
  label: "Projects",
  Icon: IconFolderKanban,
};
