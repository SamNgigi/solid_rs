// src/icons.d.ts
declare module "~icons/*" {
  import type { Component } from "solid-js";
  import type { JSX } from "@solidjs/web";
  const component: Component<JSX.SvgSVGAttributes<SVGSVGElement> & { class?: string }>;
  export default component;
}
