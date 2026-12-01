import type { ParentProps } from "solid-js";
import { css } from "@/styled-system/css";

const styles = {
  page: css({ p: "6", display: "flex", flexDirection: "column", gap: "2" }),
  title: css({ fontSize: "2xl", fontWeight: "semibold" }),
  note: css({ color: "gray.300" }),
};

/** Stand-in page for a route whose slice doesn't exist yet. */
export default function PlaceholderPage(props: ParentProps<{ title: string }>) {
  return (
    <section class={styles.page}>
      <h1 class={styles.title}>{props.title}</h1>
      <p class={styles.note}>{props.children ?? "Nothing here yet."}</p>
    </section>
  );
}
