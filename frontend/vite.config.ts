import { defineConfig, lazyPlugins } from "vite-plus";
import solid from "@solidjs/vite-plugin";
import pandacss from "@pandacss/vite";
import Icons from "unplugin-icons/vite";
import solidV2 from "eslint-plugin-solid/configs/v2";

// Layers import downwards only: app -> features -> shared.
type Restriction = ["error", { patterns: { group: string[]; message: string }[] }];
const layer = (group: string[], message: string): Restriction => [
  "error",
  { patterns: [{ group, message }] },
];

export default defineConfig(({ command }) => ({
  plugins: lazyPlugins(() => [
    // turns css() calls into plain class strings at build time
    pandacss({ transform: command === "build" }),
    solid({ start: true, diagnostics: true }),
    // scale 1 -> icons are 1em x 1em
    Icons({ compiler: "solid", scale: 1 }),
  ]),
  resolve: {
    tsconfigPaths: true,
  },
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  // vp lint reads only this block; a separate oxlint.config.ts is ignored
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }, "eslint-plugin-solid"],
    settings: solidV2.settings,
    rules: {
      ...solidV2.rules,
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        files: ["src/shared/**"],
        rules: {
          "no-restricted-imports": layer(
            ["@/app", "@/app/**", "@/features", "@/features/**"],
            "shared/ is the bottom layer: it must not import from app/ or features/.",
          ),
        },
      },
      {
        files: ["src/features/**"],
        rules: {
          "no-restricted-imports": layer(
            ["@/app", "@/app/**", "@/features", "@/features/**"],
            "A slice must not import app/ or another slice. Inside a slice, use relative imports.",
          ),
        },
      },
      {
        files: ["src/app/**", "src/App.tsx"],
        rules: {
          "no-restricted-imports": layer(
            ["@/features/*/**"],
            "Import a slice through its public index (@/features/<slice>), not its internals.",
          ),
        },
      },
    ],
  },
}));
