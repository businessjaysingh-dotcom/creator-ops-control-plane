import type { MetadataRoute } from "next";
import { metadataBase } from "@/components/landing/metadata";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/signup", "/privacy", "/terms"].map(path => ({
    url: new URL(path, metadataBase).href,
  }));
}
