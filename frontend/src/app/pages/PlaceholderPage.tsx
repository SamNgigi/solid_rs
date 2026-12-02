import type { ParentProps } from "solid-js";
import { page } from "@/shared/ui/recipes/page.recipe";

const styles = page();

/** Stand-in page for a route whose slice doesn't exist yet. */
export default function PlaceholderPage(props: ParentProps<{ title: string }>) {
  return (
    <section class={styles.root}>
      <header class={styles.header}>
        <h1 class={styles.title}>{props.title}</h1>
        <p class={styles.intro}>{props.children ?? "Nothing here yet."}</p>
      </header>
    </section>
  );
}
