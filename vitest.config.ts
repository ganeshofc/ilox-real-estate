import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["tests/e2e/**", "node_modules/**"],
  },
  resolve: {
    alias: [
      { find: /^@\/(.*)$/, replacement: path.resolve(__dirname, "./src/$1") },
      // Next.js resolves "server-only" internally; stub it so server modules
      // can be unit-tested directly instead of mirroring their logic in tests.
      { find: /^server-only$/, replacement: path.resolve(__dirname, "./tests/stubs/server-only.ts") },
    ],
  },
});
