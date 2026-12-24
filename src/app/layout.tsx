import type { Metadata, Viewport } from "next";
import { Golos_Text, Onest } from "next/font/google";
import { siteUrl } from "@/lib/env";
import { getDict } from "@/lib/i18n/server";
import "./globals.css";

// Без preload: шесть файлов (137 КБ) отнимали канал у стилей, и на медленной
// сети текст карточки появлялся на секунды позже. Теперь сначала виден текст
// системным шрифтом, а браузер загружает только нужные странице алфавиты.
const onest = Onest({
  subsets: ["cyrillic", "cyrillic-ext", "latin"],
  weight: ["600", "700", "800"],
  variable: "--font-onest",
  preload: false,
  display: "swap",
});

const golosText = Golos_Text({
  subsets: ["cyrillic", "cyrillic-ext", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-golos-text",
  preload: false,
  display: "swap",
});

const OG_LOCALE = {
  ru: "ru_RU",
  kk: "kk_KZ",
  en: "en_US",
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, dict } = await getDict();
  return {
    icons: { icon: { url: "/favicon.svg", type: "image/svg+xml", sizes: "any" } },
    metadataBase: new URL(siteUrl()),
    title: {
      default: dict.meta.title,
      template: "%s · Meder",
    },
    description: dict.meta.description,
    openGraph: {
      title: dict.meta.title,
      description: dict.meta.description,
      type: "website",
      siteName: "Meder",
      locale: OG_LOCALE[locale],
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title: dict.meta.title,
      description: dict.meta.description,
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#faf9f4",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, dict } = await getDict();

  return (
    <html lang={locale} className={`h-full ${onest.variable} ${golosText.variable}`}>
      <body className="flex min-h-full flex-col antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:border focus:border-surface focus:bg-accent focus:px-4 focus:py-2 focus:font-semibold focus:text-accent-ink focus:shadow-md"
        >
          {dict.common.skipLink}
        </a>
        {children}
      </body>
    </html>
  );
}
