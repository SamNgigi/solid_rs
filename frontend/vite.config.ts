import { defineConfig, lazyPlugins } from "vite-plus";
import solid from "@solidjs/vite-plugin";
import pandacss from "@pandacss/vite";
import Icons from "unplugin-icons/vite";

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
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
}));
