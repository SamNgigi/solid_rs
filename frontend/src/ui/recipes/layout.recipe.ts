import { sva } from "@/styled-system/css";

export const core = sva({
  slots: ["container", "top_nav", "side_nav", "main", "toggle", "label"],
  base: {
    container: {
      height: "100dvh",
      bg: "gray.950",
      color: "white",
      display: "grid",
      gridTemplateRows: "auto 1fr",
      gridTemplateAreas: `
        "top_nav top_nav"
        "side_nav main"
      `,
      // Animates fine as long as the track count stays the same (2 → 2)
      transition: "grid-template-columns 200ms ease",
      _motionReduce: { transition: "none" },
    },
    top_nav: {
      gridArea: "top_nav",
      bg: "gray.700",
    },
    side_nav: {
      gridArea: "side_nav",
      overflow: "hidden", // clip contents while the column shrinks
      minWidth: "0",
      bg: "gray.600",
    },
    main: {
      gridArea: "main",
      minWidth: "0", // stops wide content from blowing out the 1fr track
      overflow: "auto",
    },
    label: { whiteSpace: "nowrap" },
  },

  variants: {
    collapsed: {
      false: {
        container: { gridTemplateColumns: "[288px 1fr]" },
      },
      true: {
        container: { gridTemplateColumns: "[72px 1fr]" },
        label: { srOnly: true }, // hidden visually, still read by screen readers
      },
    },
    debug: {
      true: {
        container: { debug: true },
        top_nav: { debug: true },
        side_nav: { debug: true }, // was "side_nave" in your version
        main: { debug: true },
      },
    },
  },

  defaultVariants: { collapsed: false, debug: false },
});
