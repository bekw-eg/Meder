import type { Metadata, Viewport } from "next";
import { getDict } from "@/lib/i18n/server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDict();
  return {
    title: {
      default: dict.meta.title,
      template: "%s · Meder",
    },
    description: dict.meta.description,
    // Карточки людей не должны попадать в поисковики.
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b5d4b",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, dict } = await getDict();

  return (
    <html lang={locale} className="h-full">
      <body className="flex min-h-full flex-col antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
        >
          {dict.common.skipLink}
        </a>
        {children}
      </body>
    </html>
  );
}
