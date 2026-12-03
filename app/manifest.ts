import type { MetadataRoute } from "next";

import { SITE } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CyclePulse London",
    short_name: "CyclePulse",
    description: SITE.shortDescription,
    start_url: "/explore",
    scope: "/",
    display: "standalone",
    orientation: "any",
    // The splash screen on Android is composed from background_color + icon.
    background_color: "#F7F8F5",
    theme_color: "#123D30",
    categories: ["travel", "navigation", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Find a bike", url: "/explore?mode=bikes", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Find a free dock", url: "/explore?mode=docks", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
