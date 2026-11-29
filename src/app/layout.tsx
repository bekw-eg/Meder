import type { Metadata, Viewport } from "next";
import { Sofia_Sans, Unbounded } from "next/font/google";
import { getDict } from "@/lib/i18n/server";
import "./globals.css";

const unbounded = Unbounded({
  subsets: ["cyrillic", "cyrillic-ext", "latin"],
  weight: "900",
  variable: "--font-unbounded",
  display: "swap",
});

const sofiaSans = Sofia_Sans({
  subsets: ["cyrillic", "cyrillic-ext", "latin"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-sofia-sans",
  display: "swap",
});

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://meder-beta.vercel.app").replace(/\/+$/, "");

const OG_LOCALE = {
  ru: "ru_RU",
  kk: "kk_KZ",
  en: "en_US",
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const { locale, dict } = await getDict();
  return {
    metadataBase: new URL(SITE_URL),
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
  themeColor: "#191714",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, dict } = await getDict();

  return (
    <html lang={locale} className={`h-full ${unbounded.variable} ${sofiaSans.variable}`}>
      <body className="flex min-h-full flex-col antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:border-2 focus:border-ink focus:bg-accent-2 focus:px-4 focus:py-2 focus:font-bold focus:text-ink"
        >
          {dict.common.skipLink}
        </a>
        {children}
      </body>
    </html>
  );
}
