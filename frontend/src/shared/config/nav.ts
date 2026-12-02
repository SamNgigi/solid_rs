import type { Component } from "solid-js";
import type { JSX } from "@solidjs/web";

/** An icon component, as `~icons/lucide/*` provides. */
export type NavIcon = Component<JSX.SvgSVGAttributes<SVGSVGElement> & { class?: string }>;

/**
 * A link in the app's side nav. A slice exports its own from its index
 * (`teamNav`), so the slice owns its label and icon; app/ decides the order
 * and the sections.
 */
export type NavEntry = { href: string; label: string; Icon: NavIcon };
