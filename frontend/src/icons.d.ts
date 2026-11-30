// src/icons.d.ts
declare module "~icons/*" {
  import type { Component, JSX } from "solid-js";
  const component: Component<JSX.SvgSVGAttributes<SVGSVGElement> & { class?: string }>;
  export default component;
}
