import type { Metadata } from "next";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { requireUser } from "@/lib/auth";
import { OwnerLocaleProvider } from "@/lib/i18n/owner-locale";
import { ownerTranslator } from "@/lib/i18n/owner-text";
import { getLocale, getOwnerTranslator } from "@/lib/i18n/server";
import { signOut } from "../login/actions";
import { DashboardTabs } from "./dashboard-tabs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return {
    title: { default: t("Кабинет"), template: "%s · Meder" },
    robots: { index: false, follow: false },
  };
}

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const [locale, { user }] = await Promise.all([getLocale(), requireUser()]);
  const t = ownerTranslator(locale);

  return (
    <OwnerLocaleProvider locale={locale}>
      <header className="surface-dark bg-ink text-paper">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:flex-nowrap sm:px-6 sm:py-2.5">
          <Link
            href="/dashboard"
            className="font-display inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1 text-lg font-extrabold tracking-tight text-paper transition-colors hover:text-paper/85 sm:text-xl"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-5 shrink-0 text-accent-2 sm:size-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 21s-7-3.8-7-10V5.5L12 3l7 2.5V11c0 6.2-7 10-7 10z" />
              <path d="M12 8.5v5M9.5 11h5" />
            </svg>
            <span>Meder</span>
            <span className="sr-only">{t(": кабинет")}</span>
          </Link>

          {/* На телефоне разделы уходят во вторую строку на всю ширину, на широком экране — в одну линию с логотипом. */}
          <DashboardTabs className="order-3 w-full sm:order-none sm:w-auto" />

          <div className="ml-auto flex items-center gap-2">
            <LanguageSwitcher className="text-ink" />
            <form action={signOut}>
            <button
              type="submit"
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-paper/25 bg-paper/10 px-3 text-sm font-bold text-paper transition-colors hover:bg-paper/20 sm:px-4"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" />
              </svg>{t("Выйти")}</button>
            </form>
          </div>
        </div>
        <p className="sr-only">{t("Вы вошли как") + " "}{user.email}</p>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </OwnerLocaleProvider>
  );
}
