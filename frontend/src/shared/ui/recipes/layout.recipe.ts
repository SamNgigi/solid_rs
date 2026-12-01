import { sva } from "@/styled-system/css";

const ease = "200ms ease";

export const core = sva({
  slots: ["container", "top_nav", "side_nav", "main", "toggle", "label", "scrim"],
  base: {
    container: {
      "--top-nav-h": "3.5rem",
      "--side-nav-w": "288px",
      position: "relative", // positioning context for side_nav + scrim
      isolation: "isolate", // keep z-indexes local to the layout
      overflow: "hidden", // clip the off-screen panel
      height: "100dvh",
      bg: "gray.950",
      color: "white",
      display: "grid",
      gridTemplateRows: "var(--top-nav-h) 1fr",
      // side_nav spans both rows → starts at the very top, top_nav begins after it
      gridTemplateAreas: `
        "side_nav top_nav"
        "side_nav main"
      `,
      transition: `grid-template-columns ${ease}`,
      _motionReduce: { transition: "none" },
    },
    top_nav: {
      gridArea: "top_nav",
      minWidth: "0",
      display: "flex",
      alignItems: "center",
      gap: "2",
      px: "3",
      bg: "slate.700",
      // no z-index/filter/transform here, so the toggle's z-index escapes it
    },
    toggle: {
      position: "relative",
      zIndex: 30, // above scrim (10) and side_nav (20)
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      boxSize: "9",
      rounded: "md",
      cursor: "pointer",
      _hover: { bg: "white/10" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
    },
    side_nav: {
      // An absolutely positioned grid item uses its grid area as its containing
      // block, so it's full height but sits out of flow at a fixed width.
      gridArea: "side_nav",
      position: "absolute",
      insetBlock: "0",
      insetInlineStart: "0",
      width: "var(--side-nav-w)",
      zIndex: 20,
      pt: "var(--top-nav-h)", // room for the toggle that floats over it in peek mode (or a logo)
      overflowY: "auto",
      bg: "gray.700",
      transform: "translateX(-100%)",
      transition: `transform ${ease}, box-shadow ${ease}`,
      _motionReduce: { transition: "none" },
    },
    main: {
      gridArea: "main",
      minWidth: "0",
      overflow: "auto",
      bg: "slate.600",
    },
    scrim: {
      position: "absolute",
      inset: "0",
      zIndex: 10,
      pointerEvents: "none", // never steals hover/click
      backdropFilter: "blur(4px)",
      bg: "black/20",
      opacity: 0,
      transition: `opacity ${ease}`,
      _motionReduce: { transition: "none" },
    },
    label: { whiteSpace: "nowrap" },
  },

  variants: {
    state: {
      pinned: {
        container: { gridTemplateColumns: "[var(--side-nav-w) 1fr]" },
        side_nav: { transform: "translateX(0)" },
      },
      collapsed: {
        container: { gridTemplateColumns: "[0px 1fr]" },
      },
      peek: {
        container: { gridTemplateColumns: "[0px 1fr]" }, // overlay: no reflow
        side_nav: { transform: "translateX(0)", boxShadow: "2xl" },
        scrim: { opacity: 1 },
      },
    },
    debug: {
      true: {
        container: { debug: true },
        top_nav: { debug: true },
        side_nav: { debug: true },
        main: { debug: true },
      },
    },
  },

  defaultVariants: { state: "pinned", debug: false },
});
