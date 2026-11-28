import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "jsdom",
          setupFiles: ["./src/test/setup.ts"],
          include: ["src/**/*.{test,spec}.{ts,tsx}"],
          exclude: ["src/lib/historical-backfill/__tests__/batch33-9-ops-safeguards.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "catchup-ops",
          environment: "node",
          setupFiles: [],
          globalSetup: [
            "./scripts/historical/__tests__/vitest-catchup-global-setup.mjs",
          ],
          include: ["src/lib/historical-backfill/__tests__/batch33-9-ops-safeguards.test.ts"],
          pool: "forks",
          fileParallelism: false,
          isolate: false,
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});