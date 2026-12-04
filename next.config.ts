import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a production build live beside the dev server's .next (NEXT_DIST_DIR=.next-prod pnpm build).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      ...["offer", "pay", "auth"].map((directory) => ({
        source: `/${directory}/:path*`,
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      })),
      ...["brand", "icons", "leaflet"].map((directory) => ({
        source: `/${directory}/:asset*`,
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      })),
      ...["api", "auth", "offer", "pay"].map((directory) => ({
        source: `/${directory}/:path*`,
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      })),
    ];
  },
  // Clinic logos are up to 1 MB; the default Server Action limit is also 1 MB.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
};

export default nextConfig;
