import type { MetadataRoute } from "next";
import { metadataBase } from "@/components/landing/metadata";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/app", "/portal", "/api", "/auth", "/submit", "/onboard", "/login"],
    },
    sitemap: new URL("/sitemap.xml", metadataBase).href,
  };
}
