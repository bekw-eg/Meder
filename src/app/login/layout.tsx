import type { Metadata } from "next";
import { OwnerLocaleProvider } from "@/lib/i18n/owner-locale";
import { getLocale } from "@/lib/i18n/server";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function LoginLayout({ children }: LayoutProps<"/login">) {
  return <OwnerLocaleProvider locale={await getLocale()}>{children}</OwnerLocaleProvider>;
}
