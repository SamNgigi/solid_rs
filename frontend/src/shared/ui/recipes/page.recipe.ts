import { sva } from "@/styled-system/css";

/**
 * A routed page: padding, a title, an optional intro line, then content.
 * The page is as tall as the shell's main area, so a child with `flex: 1`
 * (a DataTable) can fill the rest of it and scroll inside itself.
 *
 * ```tsx
 * const styles = page();
 * <section class={styles.root}>
 *   <header class={styles.header}>
 *     <h1 class={styles.title}>Team</h1>
 *     <p class={styles.intro}>…</p>
 *   </header>
 *   …
 * </section>
 * ```
 */
export const page = sva({
  slots: ["root", "header", "title", "intro"],
  base: {
    root: {
      p: "6",
      height: "full",
      display: "flex",
      flexDirection: "column",
      gap: "6",
      minWidth: "0",
    },
    header: { display: "flex", flexDirection: "column", gap: "2" },
    title: { fontSize: "2xl", fontWeight: "semibold" },
    intro: { color: "gray.300", maxWidth: "prose" },
  },
});
