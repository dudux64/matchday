import type { NextConfig } from "next";

/**
 * MATCHDAY_EXPORT=1 builds the static copy published on GitHub Pages (`out/`, served under
 * /<repo>). Static export does not support Cache Components or Partial Prefetching yet, so they are
 * only on for the normal server build.
 */
const isExport = process.env.MATCHDAY_EXPORT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  devIndicators: false,
  ...(isExport
    ? { output: "export", basePath, trailingSlash: true, images: { unoptimized: true } }
    : { cacheComponents: true, partialPrefetching: true }),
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
