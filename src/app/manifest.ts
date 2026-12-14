import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "The Portal",
    short_name: "The Portal",
    description:
      "Campus community and forum for JMIT students, departments, batches, and clubs.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      {
        src: "/portal-logo.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/portal-logo.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
