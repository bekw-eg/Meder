import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AuthForms } from "./auth-forms";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "";
  const initialMode = params.mode === "signup" ? "signup" : "signin";
  const linkError = params.error === "confirm" || params.error === "reset" ? params.error : null;

  return (
    <>
      <SiteHeader showLanguage={false} action={{ href: "/", label: "← На главную" }} />

      <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <div className="sticker-card p-6 sm:p-7">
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

      <SiteFooter />
    </>
  );
}
