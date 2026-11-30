import { cva } from "@/styled-system/css";

export const icon = cva({
  base: { flexShrink: "0", display: "inline-block" },
  variants: {
    size: {
      sm: { boxSize: "4" }, // 16px
      md: { boxSize: "5" }, // 20px
      lg: { boxSize: "6" }, // 24px
    },
  },
  defaultVariants: { size: "md" },
});
