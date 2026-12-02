import { sva } from "@/styled-system/css";

/**
 * A routed page: padding, a title, an optional intro line, then content.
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
    root: { p: "6", display: "flex", flexDirection: "column", gap: "6", minWidth: "0" },
    header: { display: "flex", flexDirection: "column", gap: "2" },
    title: { fontSize: "2xl", fontWeight: "semibold" },
    intro: { color: "gray.300", maxWidth: "prose" },
  },
});
