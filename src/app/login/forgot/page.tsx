import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Восстановление пароля" };

export default function ForgotPasswordPage() {
  return (
    <>
      <header className="bg-ink text-paper">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="font-display text-xl tracking-wide text-paper sm:text-2xl">
            MEDER
          </Link>
          <Link href="/login" className="sticker-btn sticker-btn-dark-nav min-h-10 px-4 py-1.5 text-sm">
            ← Назад ко входу
          </Link>
        </div>
      </header>

      <main id="main" lang="ru" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <div className="sticker-card sticker-hover p-6 sm:p-7">
          <h1 className="font-display text-2xl text-ink">Забыли пароль?</h1>
          <p className="mt-2 text-sm font-medium text-muted">
            Введите email, с которым регистрировались. Мы пришлём ссылку, по которой
            можно задать новый пароль.
          </p>
          <div className="mt-6">
            <ForgotForm />
          </div>
          <p className="mt-6">
            <Link
              href="/login"
              className="font-bold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
            >
              ← Назад ко входу
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}
