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
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
