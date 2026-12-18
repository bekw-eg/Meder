import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Meder — QR-карточка экстренной помощи",
    short_name: "Meder",
    description:
      "QR-наклейка или браслет для человека с особыми потребностями: любой, кто отсканирует код, увидит, что делать и кому позвонить.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf9f4",
    theme_color: "#faf9f4",
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
