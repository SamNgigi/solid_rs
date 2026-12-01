import { sva } from "@/styled-system/css";

const ease = "200ms ease";

// Panel is visible: slide in and show immediately (no visibility delay)
const shown = {
  transform: "translateX(0)",
  visibility: "visible",
  transition: `transform ${ease}, box-shadow ${ease}, visibility 0s`,
} as const;

export const appShell = sva({
  slots: [
    // shell
    "container",
    "main",
    "scrim",
    // fixed corner (toggle + site name)
    "brand",
    "toggle",
    "site_name",
    // top nav
    "top_nav",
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
    // side nav
    "side_nav",
    "nav_section",
    "nav_heading",
    "nav_item",
    "nav_icon",
    "label",
  ],

  base: {
    // ---------------------------------------------------------------- shell
    container: {
      "--top-nav-h": "3.5rem",
      "--side-nav-w": "min(288px, 85vw)",
      "--brand-w": "10rem", // toggle + "ACME"; must stay < --side-nav-w
      // Shared metrics: the toggle and every side-nav icon use the same box
      // at the same inset, so icons line up under IconPanelLeft and labels
      // line up under "ACME".
      "--gutter": "token(spacing.3)",
      "--hit": "token(spacing.9)",
      "--gap": "token(spacing.2)",
      "--top-nav-pe": "token(spacing.3)", // top bar's right inset; overflow menu aligns to it

      position: "relative", // containing block for brand, side_nav, scrim
      isolation: "isolate", // keep z-indexes local to the layout
      overflow: "hidden", // clip the off-screen panel
      height: "100dvh",
      bg: "gray.950",
      color: "white",
      display: "grid",
      gridTemplateRows: "var(--top-nav-h) 1fr",
      // side_nav spans both rows → starts at the very top
      gridTemplateAreas: `
        "side_nav top_nav"
        "side_nav main"
      `,
      transition: `grid-template-columns ${ease}`,
      _motionReduce: { transition: "none" },
    },
    main: {
      gridArea: "main",
      minWidth: "0", // stops wide content from blowing out the 1fr track
      overflow: "auto",
      bg: "slate.600",
    },
    scrim: {
      position: "absolute",
      inset: "0",
      zIndex: 10,
      pointerEvents: "none", // never steals hover; enabled for the mobile drawer
      backdropFilter: "blur(4px)",
      bg: "black/20",
      opacity: 0,
      transition: `opacity ${ease}`,
      _motionReduce: { transition: "none" },
    },

    // ---------------------------------------------------------- fixed corner
    brand: {
      // header isn't positioned, so this resolves against the container and
      // stays put in every state
      position: "absolute",
      top: "0",
      insetInlineStart: "0",
      zIndex: 30, // above scrim (10) and side_nav (20)
      width: "var(--brand-w)",
      height: "var(--top-nav-h)",
      display: "flex",
      alignItems: "center",
      gap: "var(--gap)",
      px: "var(--gutter)",
      // Only the toggle and site name take the pointer; the rest of the block
      // falls through to the panel beneath (see the peek variant for "ACME")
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

    // ------------------------------------------------------------- top nav
    top_nav: {
      gridArea: "top_nav",
      minWidth: "0",
      display: "flex",
      pe: "var(--top-nav-pe)",
      ps: "var(--brand-w)", // collapsed/peek/mobile: clear the brand block
      bg: "slate.800",
      transition: `padding-inline-start ${ease}`,
      _motionReduce: { transition: "none" },
      // no z-index/filter/transform/container-type here: any of them would
      // trap the brand's position or z-index inside the header
    },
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

    // ------------------------------------------------------------ side nav
    side_nav: {
      // Absolutely positioned grid item: its grid area (both rows) is the
      // containing block, so it's full height but out of flow at fixed width
      gridArea: "side_nav",
      position: "absolute",
      insetBlock: "0",
      insetInlineStart: "0",
      width: "var(--side-nav-w)",
      zIndex: 20,
      display: "flex",
      flexDirection: "column",
      pt: "var(--top-nav-h)", // strip under the brand block
      pb: "3",
      overflowY: "auto",
      bg: "gray.700",
      transform: "translateX(-100%)",
      // visibility removes it from tab order + a11y tree while hidden;
      // the delay lets the slide-out finish first
      visibility: "hidden",
      transition: `transform ${ease}, box-shadow ${ease}, visibility 0s linear 200ms`,
      _motionReduce: { transition: "none" },
    },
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
  },

  variants: {
    state: {
      // First load: pinned on desktop, closed on mobile — pure CSS, no flash
      auto: {
        container: {
          gridTemplateColumns: { base: "[0px 1fr]", lg: "[var(--side-nav-w) 1fr]" },
        },
        side_nav: { lg: shown },
        top_nav: { ps: { base: "var(--brand-w)", lg: "4" } },
      },
      // User opened it: pinned on desktop, modal drawer on mobile
      open: {
        container: {
          gridTemplateColumns: { base: "[0px 1fr]", lg: "[var(--side-nav-w) 1fr]" },
        },
        side_nav: { ...shown, boxShadow: { base: "2xl", lg: "none" } },
        top_nav: { ps: { base: "var(--brand-w)", lg: "4" } },
        scrim: {
          opacity: 1,
          pointerEvents: "auto", // tap to close the drawer
          lg: { opacity: 0, pointerEvents: "none" },
        },
      },
      // User closed it (any size)
      closed: {
        container: { gridTemplateColumns: "[0px 1fr]" },
      },
      // Hover preview while closed: overlay, no reflow, blur behind
      peek: {
        container: { gridTemplateColumns: "[0px 1fr]" },
        side_nav: { ...shown, boxShadow: "2xl" },
        scrim: { opacity: 1 },
        // "ACME" sits on top of the peeking panel; let the pointer reach the
        // panel so moving from the toggle across the name keeps the peek open
        site_name: { pointerEvents: "none" },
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
