import type { Metadata } from "next";
import Link from "next/link";
import { AuthForms } from "./auth-forms";

export const metadata: Metadata = { title: "Вход" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "";
  const linkError = params.error === "confirm" || params.error === "reset" ? params.error : null;

  return (
    <>
      <header className="bg-ink text-paper">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="font-display text-xl tracking-wide text-paper sm:text-2xl">
            MEDER
          </Link>
          <Link href="/" className="sticker-btn sticker-btn-dark-nav min-h-10 px-4 py-1.5 text-sm">
            ← На главную
          </Link>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <div className="sticker-card sticker-hover p-6 sm:p-7">
          <h1 className="font-display text-2xl text-ink">Кабинет родителя</h1>
          <p className="mt-2 text-sm font-medium text-muted">
            Здесь вы создаёте карточку, печатаете QR и смотрите, когда карточку
            открывали.
          </p>
          <div className="mt-6">
            <AuthForms next={next} linkError={linkError} />
          </div>
        </div>
      </main>
    </>
  );
}
