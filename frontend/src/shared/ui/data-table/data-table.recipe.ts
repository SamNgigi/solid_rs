import { sva } from "@/styled-system/css";

/**
 * DataTable. The pencil/padlock (`icon`) is hidden until its cell's trigger
 * is hovered or has keyboard focus: the trigger carries the `group` class.
 * It sits on the cell's leading edge whatever the alignment, so icons line
 * up down a column and never sit between an end-aligned value and its header.
 */
export const dataTable = sva({
  slots: [
    "root",
    "alert",
    "alert_text",
    "alert_dismiss",
    "scroller",
    "table",
    "head_cell",
    "head_inner",
    "head_label",
    "head_button",
    "collapse_button",
    "resize_handle",
    "cell",
    "trigger",
    "value",
    "icon",
    "spinner",
    "editor",
    "tooltip",
  ],
  base: {
    // Fills what's left of a flex-column parent (the page) and scrolls inside
    // itself, so the header row can stick. Never shorter than a few rows.
    root: {
      flex: "1",
      minHeight: "48",
      display: "flex",
      flexDirection: "column",
      gap: "2",
      minWidth: "0",
    },

    // Always in the DOM (a live region must exist before its message does)
    alert: {
      display: "flex",
      alignItems: "start",
      gap: "2",
      px: "3",
      py: "2",
      rounded: "md",
      fontSize: "sm",
      bg: "red.950/60",
      borderWidth: "1px",
      borderColor: "red.500/50",
      color: "red.100",
      _empty: { display: "none" },
    },
    alert_text: { flex: "1" },
    alert_dismiss: {
      flexShrink: "0",
      display: "grid",
      placeItems: "center",
      boxSize: "6",
      rounded: "sm",
      cursor: "pointer",
      _hover: { bg: "white/10" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
    },

    scroller: {
      minHeight: "0",
      overflow: "auto",
      rounded: "lg",
      borderWidth: "1px",
      borderColor: "white/10",
      bg: "slate.800",
    },
    table: { width: "full", borderCollapse: "collapse", fontSize: "sm" },
    head_cell: {
      // Start-aligned labels line up with the values, which come after the
      // cell's 1rem icon and its gap: 0.75rem + 1rem + 0.5rem
      ps: "9",
      pe: "3",
      py: "1.5",
      textAlign: "start",
      fontWeight: "medium",
      color: "gray.300",
      whiteSpace: "nowrap",
      // Sticks to the top of the scroller. Opaque, so rows don't show
      // through; the bottom rule is a shadow, as a border would scroll away.
      position: "sticky",
      top: "0",
      zIndex: 1,
      bg: "slate.900",
      boxShadow: "inset 0 -1px 0 rgb(255 255 255 / 0.1)",
      "&[data-align=end]": { textAlign: "end" },
      // Just the expand button
      "&[data-collapsed]": { px: "1" },
    },
    // Label, then the column's buttons; on an end-aligned column the label
    // comes last, so it ends where the column's values end
    head_inner: {
      display: "flex",
      alignItems: "center",
      gap: "1",
      "[data-align=end] > &": { flexDirection: "row-reverse" },
    },
    head_label: {
      minWidth: "0",
      overflow: "hidden",
      textOverflow: "ellipsis",
      // Still names the header for assistive tech, but takes no room
      "[data-collapsed] &": { srOnly: true },
    },
    head_button: {
      flexShrink: "0",
      display: "grid",
      placeItems: "center",
      boxSize: "5",
      rounded: "sm",
      color: "gray.500",
      cursor: "pointer",
      _hover: { bg: "white/10", color: "gray.100" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
      "&[data-active]": { color: "blue.300" },
    },
    collapse_button: {
      position: "absolute",
      insetInlineStart: "1.5",
      top: "[calc(50% - 0.75rem)]",
      display: "grid",
      placeItems: "center",
      boxSize: "6",
      rounded: "sm",
      color: "gray.500",
      cursor: "pointer",
      opacity: 0,
      transition: "opacity 0.1s ease",
      _groupHover: { opacity: 1 },
      _hover: { bg: "white/10", color: "gray.100" },
      _focusVisible: { opacity: 1, outline: "2px solid", outlineColor: "blue.400" },
      _motionReduce: { transition: "none" },
      // Collapsed, it's all the header shows
      "[data-collapsed] > &": { opacity: 1 },
    },
    // Along the header's end edge; a wider hit area than the line it draws
    resize_handle: {
      position: "absolute",
      top: "0",
      bottom: "0",
      // Inside its own header: the next one, also sticky, would paint over
      // any part that stuck out (and the last one would overflow the scroller)
      insetInlineEnd: "0",
      width: "2",
      zIndex: 1,
      cursor: "col-resize",
      touchAction: "none",
      _before: {
        content: '""',
        position: "absolute",
        top: "2",
        bottom: "2",
        insetInlineEnd: "0",
        width: "[2px]",
        rounded: "full",
        bg: "white/10",
      },
      _hover: { _before: { bg: "blue.400" } },
      _focusVisible: { outline: "none", _before: { bg: "blue.400" } },
    },
    cell: {
      p: "0", // the trigger or editor fills the cell
      overflow: "hidden", // a narrowed column clips, it doesn't push
      // Out of sight, and out of the tab order and accessibility tree
      "&[data-collapsed] > *": { visibility: "hidden" },
      borderTopWidth: "1px",
      borderColor: "white/5",
      "tr:first-child > &": { borderTopWidth: "0" },
    },

    trigger: {
      width: "full",
      minHeight: "10",
      display: "flex",
      alignItems: "center",
      gap: "2",
      px: "3",
      py: "2",
      textAlign: "start",
      color: "inherit",
      cursor: "pointer",
      _hover: { bg: "white/5" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400", outlineOffset: "-2px" },
      "&[data-state=locked]": { cursor: "default", color: "gray.400" },
      "&[data-error]": { boxShadow: "inset 0 0 0 2px token(colors.red.400)" },
    },
    // First in the DOM (tests and slices read the first span), drawn after the icon
    value: {
      flex: "1",
      minWidth: "0",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      "[data-align=end] > &": { textAlign: "end" },
    },
    icon: {
      order: "-1",
      flexShrink: "0",
      color: "gray.400",
      opacity: 0,
      transition: "opacity 0.1s ease",
      _groupHover: { opacity: 1 },
      _groupFocusVisible: { opacity: 1 },
      _motionReduce: { transition: "none" },
    },
    spinner: {
      order: "-1",
      flexShrink: "0",
      boxSize: "3.5",
      rounded: "full",
      borderWidth: "2px",
      borderColor: "currentColor",
      borderTopColor: "transparent",
      color: "blue.300",
      animation: "spin",
    },

    editor: {
      // Width 0, stretched by min-width: the input's own preferred width
      // would otherwise widen its column and shift the table while editing
      width: "0",
      minWidth: "full",
      minHeight: "10",
      px: "3",
      py: "2",
      bg: "slate.950",
      color: "white",
      outline: "2px solid",
      outlineColor: "blue.400",
      outlineOffset: "-2px",
      colorScheme: "dark", // dark native pickers for date and select
      "&[aria-invalid=true]": { outlineColor: "red.400" },
      "&[data-align=end]": { textAlign: "end" },
    },

    tooltip: {
      position: "fixed",
      inset: "auto",
      margin: "0",
      maxWidth: "64",
      px: "2",
      py: "1",
      rounded: "md",
      fontSize: "xs",
      bg: "gray.900",
      color: "white",
      borderWidth: "1px",
      borderColor: "white/15",
      shadow: "lg",
    },
  },
});
