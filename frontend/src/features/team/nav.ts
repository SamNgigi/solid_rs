import type { NavEntry } from "@/shared/config/nav";
import IconUsers from "~icons/lucide/users";

/** Team's side-nav link; app/ places it. The path matches app/routes.tsx. */
export const teamNav: NavEntry = { href: "/team", label: "Team", Icon: IconUsers };
