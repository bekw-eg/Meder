import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Meder — QR-карточка экстренной помощи",
    short_name: "Meder",
    description:
      "QR-наклейка или браслет для человека с особыми потребностями: любой, кто отсканирует код, увидит, что делать и кому позвонить.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f6f2",
    theme_color: "#10171e",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
