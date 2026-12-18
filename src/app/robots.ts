import type { MetadataRoute } from "next";
import { publicOrigin } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Leave pages with noindex accessible so crawlers can read the directive.
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/"] },
    sitemap: publicOrigin + "/sitemap.xml",
  };
}
