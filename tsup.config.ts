import { defineConfig } from "tsup";

export default defineConfig({
  entry: { TagRenderReact: "lib/index.ts" },
  splitting: false,
  sourcemap: true,
  clean: true,
  minify: true,
  dts: {
    compilerOptions: {
      ignoreDeprecations: "6.0",
    },
  },
  tsconfig: "tsconfig.app.json",
  format: ["esm"],
  outDir: "dist",
});
