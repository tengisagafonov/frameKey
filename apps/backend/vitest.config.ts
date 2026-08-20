import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.spec.ts", "test/**/*.spec.ts"],
    setupFiles: ["reflect-metadata"],
  },
  plugins: [
    // esbuild drops decorator metadata, which Nest's DI relies on.
    swc.vite({ module: { type: "es6" } }),
  ],
});
