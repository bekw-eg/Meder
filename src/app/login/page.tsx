import { AuthLayout } from "@/components/layout/auth-layout";
import { getDict, getOwnerTranslator } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AuthForms } from "./auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getOwnerTranslator();
  return { title: t("Вход") };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const [{ dict }, t, params] = await Promise.all([getDict(), getOwnerTranslator(), searchParams]);
  const next = typeof params.next === "string" ? params.next : "";
  const initialMode = params.mode === "signup" ? "signup" : "signin";
  const linkError = params.error === "confirm" || params.error === "reset" || params.error === "google" ? params.error : null;

  return (
    <>
      <SiteHeader action={{ href: "/", label: dict.common.backHome }} />

      <AuthLayout mode="card" title={t("Кабинет родителя")} description={t("Карточки, печать QR и журнал открытий.")}>
        <AuthForms next={next} linkError={linkError} initialMode={initialMode} />
      </AuthLayout>

      <SiteFooter showLogin={false} />
    </>
  );
}
