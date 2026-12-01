import { sva } from "@/styled-system/css";

/**
 * Side nav contents (the panel itself is appShell's side_nav slot).
 * Reads --gutter, --hit and --gap from appShell's container so icons line up
 * under the toggle and labels under the site name.
 */
export const sideNav = sva({
  slots: ["nav_section", "nav_heading", "nav_item", "nav_icon", "label"],

  base: {
    nav_section: {
      display: "flex",
      flexDirection: "column",
      gap: "1",
      px: "var(--gutter)", // same inset as brand → icons share the toggle's x
      py: "2",
      _last: { mt: "auto" }, // footer section sticks to the bottom
    },
    nav_heading: {
      ps: "calc(var(--hit) + var(--gap))", // lines up with labels / "ACME"
      pb: "1",
      fontSize: "xs",
      fontWeight: "medium",
      textTransform: "uppercase",
      letterSpacing: "wider",
      color: "gray.400",
    },
    nav_item: {
      display: "flex",
      alignItems: "center",
      gap: "var(--gap)",
      h: "var(--hit)",
      rounded: "md",
      fontSize: "sm",
      color: "gray.300",
      _hover: { bg: "white/10", color: "white" },
      // data-active: the router's prefix match, so /team/42 still lights "Team"
      "&:is([aria-current=page], [data-active])": { bg: "white/15", color: "white" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
    },
    nav_icon: {
      flexShrink: "0",
      display: "grid",
      placeItems: "center",
      boxSize: "var(--hit)", // same box as the toggle → centres align
    },
    label: { whiteSpace: "nowrap" },
  },
});
