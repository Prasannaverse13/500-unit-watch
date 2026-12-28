import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The Kaval phone app also runs as a web page from another origin (Expo web),
  // so the API answers cross-origin calls. No cookies or user sessions are used.
  // The phone app's web build lives in public/app (npm run web:build). Files are
  // served first; any other /app/... path is a screen, so it gets the app page.
  async rewrites() {
    return [
      { source: "/try", destination: "/try/index.html" },
      { source: "/app", destination: "/app/index.html" },
      { source: "/app/:path*", destination: "/app/index.html" },
    ];
  },
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type" },
        ],
      },
    ];
  },
};

export default nextConfig;
