import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' data: blob:${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const noindex = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, noimageindex, nosnippet" },
  { key: "Referrer-Policy", value: "no-referrer" },
];

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  serverExternalPackages: ["sharp"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "accelerometer=(self), gyroscope=(self), geolocation=(), microphone=()" },
        ],
      },
      // card pages must stay crawlable-but-noindex: a robots.txt block would hide this
      // header from search engines and would also break link previews in chat apps.
      { source: "/c/:path*", headers: noindex },
      { source: "/d/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
    ];
  },
};
export default config;
