import { createMemo, createSignal } from "solid-js";
import { core } from "@/ui/recipes/layout.recipe";
import { icon } from "@/ui/recipes/icon.recipe";
import IconDashboard from "~icons/lucide/layout-dashboard";
import IconPanelLeft from "~icons/lucide/panel-left";

export default function ProductRoot() {
  const [collapsed, setCollapsed] = createSignal(false);

  // Call the recipe once per state change, not once per slot
  const styles = createMemo(() => core({ collapsed: collapsed() }));

  return (
    <div class={styles().container}>
      <header class={styles().top_nav}>
        <div style={{ display: "flex" }}>
          <button
            type="button"
            class={styles().toggle}
            aria-controls="side-nav"
            aria-expanded={collapsed() ? "false" : "true"}
            aria-label={collapsed() ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((c) => !c)}
          >
            <IconPanelLeft class={icon()} aria-hidden="true" />
          </button>
          <nav aria-label="Account and Settings">TOP NAV</nav>
        </div>
      </header>

      <nav id="side-nav" aria-label="Main" class={styles().side_nav}>
        <a href="/dashboard" title={collapsed() ? "Dashboard" : undefined}>
          <IconDashboard class={icon()} aria-hidden="true" />
          <span class={styles().label}>Dashboard</span>
        </a>
      </nav>

      <main class={styles().main}>MAIN</main>
    </div>
  );
}
