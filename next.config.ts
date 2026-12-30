import type { NextConfig } from "next";

// Cache Components stays off on purpose: every screen shows live money and stock
// figures, so pages must always be rendered from the database, never from a cache.
const nextConfig: NextConfig = {
  devIndicators: false, // It sits on top of the bottom menu.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
