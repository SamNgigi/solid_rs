import { cva } from "@/styled-system/css";

export const memberAvatar = cva({
  base: {
    flexShrink: "0",
    display: "inline-grid",
    placeItems: "center",
    rounded: "full",
    fontWeight: "semibold",
    color: "white",
    lineHeight: "1",
    userSelect: "none",
  },
  variants: {
    size: {
      sm: { boxSize: "6", fontSize: "2xs" },
      md: { boxSize: "8", fontSize: "xs" },
    },
    // Picked from the member id, so a person keeps their colour everywhere
    tone: {
      0: { bg: "teal.700" },
      1: { bg: "indigo.600" },
      2: { bg: "amber.700" },
      3: { bg: "rose.700" },
      4: { bg: "sky.700" },
      5: { bg: "violet.700" },
    },
  },
  defaultVariants: { size: "md", tone: 0 },
});

export const AVATAR_TONES = 6;
