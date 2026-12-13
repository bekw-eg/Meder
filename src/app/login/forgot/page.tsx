import { AuthLayout } from "@/components/layout/auth-layout";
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

      <AuthLayout mode="send" title={t("Забыли пароль?")} description={t("Введите email, с которым регистрировались. Мы пришлём ссылку, по которой можно задать новый пароль.")}>
        <ForgotForm />
        <p>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-bold text-ink underline decoration-accent/60 decoration-2 underline-offset-4 hover:text-accent"
          >{t("← Назад ко входу")}</Link>
        </p>
      </AuthLayout>

      <SiteFooter showLogin={false} />
    </>
  );
}
