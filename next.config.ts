import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Served at nycnow.app/blockwatch (hub proxy). proxy.ts maps the standalone domain root onto it.
  basePath: "/blockwatch",
  cacheComponents: true,
  partialPrefetching: true,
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
