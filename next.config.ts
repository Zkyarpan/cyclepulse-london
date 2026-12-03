import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: {
    /**
     * Live TfL availability. Fresh for 60 s on the server, served
     * stale-while-revalidate up to 4 min. `expire` < 5 min keeps it out of
     * prerendered HTML, so live counts are never frozen at build time.
     */
    live: {
      stale: 30,
      revalidate: 60,
      expire: 240,
    },
  },
  poweredByHeader: false,
  async redirects() {
    // /insights became the Intelligence workspace in the agent-first redesign.
    return [{ source: "/insights", destination: "/intelligence", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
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
