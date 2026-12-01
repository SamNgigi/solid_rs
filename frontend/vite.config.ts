import { defineConfig, lazyPlugins } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import solid from "@solidjs/vite-plugin";
import pandacss from "@pandacss/vite";
import Icons from "unplugin-icons/vite";
import solidV2 from "eslint-plugin-solid/configs/v2";

// Layers import downwards only: app -> features -> entities -> shared.
// Only `@/` imports are checked; a relative path that climbs out of a slice
// or an entity isn't caught.
const APP = ["@/app", "@/app/**"];
const FEATURES = ["@/features", "@/features/**"];
const ENTITY_INTERNALS = "@/entities/*/**"; // anything past an entity's index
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
  // Component tests run in a real browser (Chromium via Playwright).
  // Once per machine: vp exec playwright install chromium
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // Vitest skips CSS by default; the shell's behaviour depends on it
    // (Panda appends its styles to App.css through the @layer declaration)
    css: true,
    browser: {
      enabled: true,
      headless: true,
      // PLAYWRIGHT_CHROMIUM_PATH: use an existing Chrome/Chromium instead of
      // Playwright's download (e.g. a CI image that already has one)
      provider: playwright({
        launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH },
      }),
      instances: [{ browser: "chromium" }],
    },
  },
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
            [...APP, ...FEATURES, "@/entities", "@/entities/**"],
            "shared/ is the bottom layer: it must not import from app/, features/ or entities/.",
          ),
        },
      },
      {
        files: ["src/entities/**"],
        rules: {
          "no-restricted-imports": layer(
            [...APP, ...FEATURES, ENTITY_INTERNALS],
            "An entity imports only shared/ and other entities' public index (@/entities/<name>). Inside an entity, use relative imports.",
          ),
        },
      },
      {
        files: ["src/features/**"],
        rules: {
          "no-restricted-imports": layer(
            [...APP, ...FEATURES, ENTITY_INTERNALS],
            "A slice must not import app/ or another slice, and imports an entity through its index (@/entities/<name>). Inside a slice, use relative imports.",
          ),
        },
      },
      {
        files: ["src/app/**", "src/App.tsx"],
        rules: {
          "no-restricted-imports": layer(
            ["@/features/*/**", ENTITY_INTERNALS],
            "Import a slice or an entity through its public index (@/features/<slice>, @/entities/<name>), not its internals.",
          ),
        },
      },
    ],
  },
}));
