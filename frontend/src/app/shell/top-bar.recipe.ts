import { sva } from "@/styled-system/css";

/**
 * Top bar contents. No sidebar-state variants: the bar reflows through its
 * container query, not through the shell state.
 * Reads --top-nav-h and --top-nav-pe from appShell's container.
 */
export const topBar = sva({
  slots: [
    "top_bar",
    "search",
    "search_input",
    "actions",
    "links",
    "link",
    "more_button",
    "more_menu",
    "menu_link",
    "avatar",
  ],

  base: {
    // Container-query host for the top nav contents
    top_bar: {
      flex: "1",
      minWidth: "0",
      display: "flex",
      alignItems: "center",
      gap: { base: "2", md: "4" },
      containerType: "inline-size",
    },
    search: {
      flex: "1", // absorbs width changes when the sidebar pins
      minWidth: "0",
      maxW: "md",
      display: "flex",
      alignItems: "center",
      gap: "2",
      h: "9",
      px: "3",
      rounded: "md",
      bg: "white/10",
      color: "gray.300",
      _focusWithin: { outline: "2px solid", outlineColor: "blue.400" },
    },
    search_input: {
      flex: "1",
      minWidth: "0",
      bg: "transparent",
      outline: "none",
      color: "white",
      _placeholder: { color: "gray.400" },
    },
    // links + overflow + avatar travel together, pinned right
    actions: {
      display: "flex",
      alignItems: "center",
      gap: "1",
      ms: "auto",
      flexShrink: "0",
    },
    links: {
      display: "none",
      alignItems: "center",
      gap: "1",
      "@container (min-width: 34rem)": { display: "flex" },
    },
    link: {
      px: "3",
      py: "1.5",
      rounded: "md",
      fontSize: "sm",
      color: "gray.200",
      whiteSpace: "nowrap",
      _hover: { bg: "white/10", color: "white" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
    },
    more_button: {
      display: "grid",
      placeItems: "center",
      boxSize: "9",
      rounded: "md",
      cursor: "pointer",
      color: "gray.200",
      _hover: { bg: "white/10", color: "white" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
      "@container (min-width: 34rem)": { display: "none" },
    },
    more_menu: {
      // override the UA popover defaults (centred via inset:0 + margin:auto)
      position: "fixed",
      inset: "auto",
      top: "calc(var(--top-nav-h) - token(spacing.1))",
      right: "var(--top-nav-pe)",
      m: "0",
      minW: "48",
      p: "1",
      display: "flex",
      flexDirection: "column",
      gap: "0.5",
      rounded: "lg",
      bg: "slate.800",
      color: "white",
      border: "1px solid",
      borderColor: "white/10",
      boxShadow: "xl",
      // display:flex overrides the UA's hidden-when-closed rule; restore it
      "&:not(:popover-open)": { display: "none" },
      // bar widened past the breakpoint while open → hide the stale menu
      "@container (min-width: 34rem)": { display: "none" },
    },
    menu_link: {
      display: "flex",
      alignItems: "center",
      px: "3",
      h: "9",
      rounded: "md",
      fontSize: "sm",
      color: "gray.200",
      _hover: { bg: "white/10", color: "white" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
    },
    avatar: {
      flexShrink: "0",
      ms: "1",
      boxSize: "8",
      rounded: "full",
      bg: "blue.500",
      display: "grid",
      placeItems: "center",
      fontSize: "xs",
      fontWeight: "semibold",
      cursor: "pointer",
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
    },
  },
});
