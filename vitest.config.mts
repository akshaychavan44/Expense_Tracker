import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const local = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": local("./src"),
      // "server-only" throws outside Next.js; the tests run server code directly.
      "server-only": local("./tests/empty.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: "./tests/global-setup.mjs",
    // The files share one test database, so they must not run at the same time.
    fileParallelism: false,
  },
});
