import type { MetadataRoute } from "next";
import { themeColor } from "@/components/landing/metadata";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cadence Ops",
    short_name: "Cadence",
    start_url: "/app",
    display: "standalone",
    background_color: themeColor,
    theme_color: themeColor,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
