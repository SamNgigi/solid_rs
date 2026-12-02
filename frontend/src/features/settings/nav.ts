import type { NavEntry } from "@/shared/config/nav";
import IconSettings from "~icons/lucide/settings";

/** Settings' side-nav link; app/ places it. The path matches app/routes.tsx. */
export const settingsNav: NavEntry = { href: "/settings", label: "Settings", Icon: IconSettings };
