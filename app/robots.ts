import type { MetadataRoute } from "next";
// /c/ and /d/ are kept out of search with a noindex header (see next.config.ts), which
// crawlers can only obey if they are allowed to read it.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" } };
}
