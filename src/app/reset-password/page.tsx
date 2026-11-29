import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { NewPasswordForm } from "./new-password-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Новый пароль",
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage() {
  // Сюда попадают по ссылке из письма: сессия уже создана. Без неё — на вход.
  await requireUser();

  return (
    <>
      <header className="bg-ink text-paper">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="font-display text-xl tracking-wide text-paper sm:text-2xl">
            MEDER
          </Link>
        </div>
      </header>

      <main id="main" lang="ru" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <div className="sticker-card sticker-hover p-6 sm:p-7">
          <h1 className="font-display text-2xl text-ink">Новый пароль</h1>
          <p className="mt-2 text-sm font-medium text-muted">
            Придумайте пароль, которым будете входить в кабинет. Минимум 8 символов.
          </p>
          <div className="mt-6">
            <NewPasswordForm />
          </div>
        </div>
      </main>
    </>
  );
}
