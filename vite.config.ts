/// <reference types="vitest" />
import { defineConfig } from "vitest/config";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { resolve } from "node:path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  build: {
    lib: {
      entry: resolve(import.meta.dirname, "lib/TagRenderer.tsx"),
      name: "TagRenderReact",
      // the proper extensions will be added
      fileName: "tag-render-react",
    },
    rolldownOptions: {
      // make sure to externalize deps that shouldn't be bundled
      // into your library
      external: ["react"],
      output: {
        // Provide global variables to use in the UMD build
        // for externalized deps
        globals: {
          react: "React",
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./test-setup.ts"],
    coverage: {
      provider: "v8", // or 'istanbul'
      enabled: true,
    },
    globals: true,
    restoreMocks: true,
  },
});
