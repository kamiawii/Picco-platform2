import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PICCO",
    short_name: "PICCO",
    description: "Connect, create and discover on PICCO.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f7f9fd",
    theme_color: "#2864e8",
    icons: [
      { src: "/picco-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }
    ],
  };
}
