import type { Metadata } from "next";
import { getOwnerTranslator } from "@/lib/i18n/server";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getDict } from "@/lib/i18n/server";
import { ForgotForm } from "./forgot-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return { title: t("Восстановление пароля") };
}

export default async function ForgotPasswordPage() {
  const t = await getOwnerTranslator();
  const { dict } = await getDict();

  return (
    <>
      <SiteHeader action={{ href: "/", label: dict.common.backHome }} />

      <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <div className="sticker-card p-6 sm:p-7">
          <h1 className="font-display text-2xl text-ink">{t("Забыли пароль?")}</h1>
          <p className="mt-2 text-sm font-medium text-muted">{t("Введите email, с которым регистрировались. Мы пришлём ссылку, по которой можно задать новый пароль.")}</p>
          <div className="mt-6">
            <ForgotForm />
          </div>
          <p className="mt-6">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center font-bold text-ink underline decoration-accent/60 decoration-2 underline-offset-4 hover:text-accent"
            >{t("← Назад ко входу")}</Link>
          </p>
        </div>
      </main>

      <SiteFooter showLogin={false} />
    </>
  );
}
