import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getDict } from "@/lib/i18n/server";
import { AuthForms } from "./auth-forms";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const [{ locale, dict }, params] = await Promise.all([getDict(), searchParams]);
  const next = typeof params.next === "string" ? params.next : "";
  const initialMode = params.mode === "signup" ? "signup" : "signin";
  const linkError = params.error === "confirm" || params.error === "reset" ? params.error : null;

  return (
    <>
      <SiteHeader showLanguage={false} action={{ href: "/", label: dict.common.backHome }} />

      <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        {locale !== "ru" ? (
          <p
            role="status"
            className="mb-4 rounded-2xl border border-rule bg-paper-2 px-4 py-3 text-sm font-medium text-ink-2"
          >
            {dict.common.dashboardRuOnly}
          </p>
        ) : null}

        <div lang="ru" className="sticker-card p-6 sm:p-7">
          <h1 className="font-display text-2xl text-ink">Кабинет родителя</h1>
          <p className="mt-2 text-sm font-medium text-muted">
            Здесь вы создаёте карточку, печатаете QR и смотрите, когда карточку
            открывали.
          </p>
          <div className="mt-6">
            <AuthForms next={next} linkError={linkError} initialMode={initialMode} />
          </div>
        </div>
      </main>

      <SiteFooter showLogin={false} />
    </>
  );
}
