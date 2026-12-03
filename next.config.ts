import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Every deploy builds in a fresh release directory (deploy/deploy.sh), so a
    // Turbopack build cache is never read back. Writing it kept `next build` busy
    // for ~17 minutes after the route table on the 2 GB server (#182).
    turbopackFileSystemCacheForBuild: false,
  },
  // The MCP endpoint serves the blog's markdown guide from `docs/` (docs/mcp.md §5).
  outputFileTracingIncludes: {
    "/sites/admin/mcp": ["./docs/blog-markdown.md"],
    // The generated Claude Wrapped page is served as a file (issue #193).
    "/sites/main/[lang]/wrapped": [
      "./content/wrapped/claude-wrapped-2026.html",
    ],
    // The private page at us.chestlyace.me is served as a file (#195).
    "/sites/us": ["./content/us/index.html"],
  },
};

export default nextConfig;
