import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Khade Khata",
    short_name: "Khata",
    description: "Sales, suppliers and stock for the shop.",
    start_url: "/",
    display: "standalone",
    background_color: "#f1f2f4",
    theme_color: "#1c2f45",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
