import "./owner.css";
import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import { Container } from "@/components/layout";
import { Icon } from "@/components/ui/icon";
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
      <header className="site-bar owner-bar no-print">
        <Container size="content" className="bar-inner">
          <Brand href="/dashboard" suffix={t(": кабинет")} />
          <DashboardTabs />
          <LanguageSwitcher />
          <form action={signOut}>
            <button type="submit" className="bar-link" aria-label={t("Выйти")}>
              <Icon name="exit" /><span className="hidden sm:inline">{t("Выйти")}</span>
            </button>
          </form>
        </Container>
        <p className="sr-only">{t("Вы вошли как") + " "}{user.email}</p>
      </header>
      <Container as="main" size="content" id="main" className="owner-main">
        {children}
      </Container>
    </OwnerLocaleProvider>
  );
}
