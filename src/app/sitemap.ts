import type { MetadataRoute } from "next";
import { guides } from "@/lib/guides";
import { metadataBase } from "@/components/landing/metadata";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/", "/signup", "/guides", ...guides.map(guide => `/guides/${guide.slug}`),
    "/changelog", "/privacy", "/terms",
  ];
  return paths.map(path => ({ url: new URL(path, metadataBase).href }));
}
