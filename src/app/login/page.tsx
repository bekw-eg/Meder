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
  const linkError = params.error === "confirm" || params.error === "reset" ? params.error : null;

  return (
    <>
      <SiteHeader action={{ href: "/", label: dict.common.backHome }} />

      <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <div className="sticker-card p-6 sm:p-7">
          <h1 className="font-display text-2xl text-ink">{t("Кабинет родителя")}</h1>
          <p className="mt-1.5 text-sm font-medium text-muted">{t("Карточки, печать QR и журнал открытий.")}</p>
          <div className="mt-6">
            <AuthForms next={next} linkError={linkError} initialMode={initialMode} />
          </div>
        </div>
      </main>

      <SiteFooter showLogin={false} />
    </>
  );
}
