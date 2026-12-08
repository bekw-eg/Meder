import type { Metadata } from "next";
import { OwnerLocaleProvider } from "@/lib/i18n/owner-locale";
import { ownerTranslator } from "@/lib/i18n/owner-text";
import { getLocale, getOwnerTranslator } from "@/lib/i18n/server";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/lib/auth";
import { NewPasswordForm } from "./new-password-form";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return {
    title: t("Новый пароль"),
    robots: { index: false, follow: false },
  };
}

export default async function ResetPasswordPage() {
  // Сюда попадают по ссылке из письма: сессия уже создана. Без неё — на вход.
  const [locale] = await Promise.all([getLocale(), requireUser()]);
  const t = ownerTranslator(locale);

  return (
    <>
      <SiteHeader action={null} />

      <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <div className="sticker-card p-6 sm:p-7">
          <h1 className="font-display text-2xl text-ink">{t("Новый пароль")}</h1>
          <p className="mt-2 text-sm font-medium text-muted">{t("Придумайте пароль, которым будете входить в кабинет. Минимум 8 символов.")}</p>
          <div className="mt-6">
            <OwnerLocaleProvider locale={locale}><NewPasswordForm /></OwnerLocaleProvider>
          </div>
        </div>
      </main>
    </>
  );
}
