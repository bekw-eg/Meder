import type { NextConfig } from "next";

// Cache Components выключены осознанно: почти все страницы Meder
// динамические (сессия владельца, запись в журнал сканирований),
// поэтому используем классическую модель рендеринга по запросу.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(self)",
  },
];

// Первый адрес, на котором печатались QR. Когда NEXT_PUBLIC_SITE_URL указывает
// на постоянный домен, старые наклейки должны продолжать открываться: все
// запросы к этому хосту навсегда перенаправляются на новый адрес.
const LEGACY_HOST = "meder-beta.vercel.app";
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");
const legacyRedirect =
  siteUrl.startsWith("https://") && new URL(siteUrl).host !== LEGACY_HOST
    ? [
        {
          source: "/:path*",
          has: [{ type: "host" as const, value: LEGACY_HOST }],
          destination: `${siteUrl}/:path*`,
          permanent: true,
        },
      ]
    : [];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return legacyRedirect;
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Адрес фонограммы содержит её версию (src/lib/meder-voice.ts).
      {
        source: "/voice/:file",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
