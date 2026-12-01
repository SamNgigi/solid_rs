import { sva } from "@/styled-system/css";

const ease = "200ms ease";

// Panel is visible: show immediately
const shown = {
  transform: "translateX(0)",
  visibility: "visible",
  transition: `transform ${ease}, box-shadow ${ease}, visibility 0s`,
} as const;

export const core = sva({
  slots: [
    "container",
    "brand",
    "toggle",
    "site_name",
    "top_nav",
    "top_bar",
    "search",
    "search_input",
    "links",
    "link",
    "avatar",
    "side_nav",
    "nav_section",
    "nav_heading",
    "nav_item",
    "nav_icon",
    "label",
    "main",
    "scrim",
  ],
  base: {
    container: {
      "--top-nav-h": "3.5rem",
      "--side-nav-w": "min(288px, 85vw)",
      "--brand-w": "10rem",
      // Shared metrics: toggle and nav icons use the same box at the same inset
      "--gutter": "token(spacing.3)",
      "--hit": "token(spacing.9)",
      "--gap": "token(spacing.2)",
      position: "relative",
      isolation: "isolate",
      overflow: "hidden",
      height: "100dvh",
      bg: "gray.950",
      color: "white",
      display: "grid",
      gridTemplateRows: "var(--top-nav-h) 1fr",
      gridTemplateAreas: `
        "side_nav top_nav"
        "side_nav main"
      `,
      transition: `grid-template-columns ${ease}`,
      _motionReduce: { transition: "none" },
    },

    brand: {
      position: "absolute",
      top: "0",
      insetInlineStart: "0",
      zIndex: 30,
      width: "var(--brand-w)",
      height: "var(--top-nav-h)",
      display: "flex",
      alignItems: "center",
      gap: "var(--gap)",
      px: "var(--gutter)",
      pointerEvents: "none",
    },
    toggle: {
      pointerEvents: "auto",
      flexShrink: "0",
      display: "grid",
      placeItems: "center",
      boxSize: "var(--hit)",
      rounded: "md",
      cursor: "pointer",
      _hover: { bg: "white/10" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
    },
    site_name: {
      pointerEvents: "auto",
      fontWeight: "bold",
      letterSpacing: "wider",
      whiteSpace: "nowrap",
    },

    top_nav: {
      gridArea: "top_nav",
      minWidth: "0",
      display: "flex",
      pe: "3",
      ps: "var(--brand-w)",
      bg: "slate.800",
      transition: `padding-inline-start ${ease}`,
      _motionReduce: { transition: "none" },
    },
    // Container-query host. Must NOT be top_nav itself: container-type adds
    // layout containment, which would make the header the brand's containing block.
    top_bar: {
      flex: "1",
      minWidth: "0",
      display: "flex",
      alignItems: "center",
      gap: { base: "2", md: "4" },
      containerType: "inline-size",
    },
    search: {
      flex: "1",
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
    links: {
      display: "none",
      alignItems: "center",
      gap: "1",
      ms: "auto",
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
    },
    avatar: {
      flexShrink: "0",
      ms: "auto",
      boxSize: "8",
      rounded: "full",
      bg: "blue.500",
      display: "grid",
      placeItems: "center",
      fontSize: "xs",
      fontWeight: "semibold",
    },

    side_nav: {
      gridArea: "side_nav",
      position: "absolute",
      insetBlock: "0",
      insetInlineStart: "0",
      width: "var(--side-nav-w)",
      zIndex: 20,
      display: "flex",
      flexDirection: "column",
      pt: "var(--top-nav-h)",
      pb: "3",
      overflowY: "auto",
      bg: "gray.700",
      transform: "translateX(-100%)",
      // visibility removes it from the tab order and a11y tree while hidden;
      // the delay lets the slide-out finish first
      visibility: "hidden",
      transition: `transform ${ease}, box-shadow ${ease}, visibility 0s linear 200ms`,
      _motionReduce: { transition: "none" },
    },
    nav_section: {
      display: "flex",
      flexDirection: "column",
      gap: "1",
      px: "var(--gutter)", // same inset as the brand → icons share the toggle's x
      py: "2",
      _last: { mt: "auto" }, // footer section (Settings) sticks to the bottom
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
      _currentPage: { bg: "white/15", color: "white" },
      _focusVisible: { outline: "2px solid", outlineColor: "blue.400" },
    },
    nav_icon: {
      flexShrink: "0",
      display: "grid",
      placeItems: "center",
      boxSize: "var(--hit)", // same box as the toggle → centres align
    },
    label: { whiteSpace: "nowrap" },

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
      pointerEvents: "none",
      backdropFilter: "blur(4px)",
      bg: "black/20",
      opacity: 0,
      transition: `opacity ${ease}`,
      _motionReduce: { transition: "none" },
    },
  },

  variants: {
    state: {
      // First load: pinned on desktop, closed on mobile — pure CSS, no flash
      auto: {
        container: { gridTemplateColumns: { base: "[0px 1fr]", lg: "[var(--side-nav-w) 1fr]" } },
        side_nav: { lg: shown },
        top_nav: { ps: { base: "var(--brand-w)", lg: "4" } },
      },
      // Pinned on desktop; modal drawer on mobile
      open: {
        container: { gridTemplateColumns: { base: "[0px 1fr]", lg: "[var(--side-nav-w) 1fr]" } },
        side_nav: { ...shown, boxShadow: { base: "2xl", lg: "none" } },
        top_nav: { ps: { base: "var(--brand-w)", lg: "4" } },
        scrim: {
          opacity: 1,
          pointerEvents: "auto", // tap to close
          lg: { opacity: 0, pointerEvents: "none" },
        },
      },
      closed: {
        container: { gridTemplateColumns: "[0px 1fr]" },
      },
      peek: {
        container: { gridTemplateColumns: "[0px 1fr]" },
        side_nav: { ...shown, boxShadow: "2xl" },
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

  defaultVariants: { state: "auto", debug: false },
});
