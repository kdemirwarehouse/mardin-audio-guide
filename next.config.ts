import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Two root layouts (site + admin) need a global 404 page (ADR-007).
    globalNotFound: true,
    // The audio upload (T15a) sends an MP3 of up to 4 MB through a Server Action; the default limit is 1 MB.
    // 5 MB = the 4 MB file limit (src/lib/tts/upload.ts) plus room for the multipart overhead.
    serverActions: { bodySizeLimit: "5mb" },
  },
  cacheComponents: true,
  // The QR sheet route reads its font with `join(process.cwd(), "<literal>")` (src/features/qr/sheet.ts). The tracer
  // happens to follow that today (checked on Next 16, Turbopack); listing the file makes it a guarantee (ADR-023).
  outputFileTracingIncludes: {
    "/api/admin/qr/sheet": ["./src/features/qr/fonts/NotoSans-Regular.ttf"],
  },
  async headers() {
    return [
      {
        // The service worker file must never be served from a cache, or a new deploy would not reach visitors (ADR-022 §1).
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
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
