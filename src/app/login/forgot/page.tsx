import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Восстановление пароля" };

export default function ForgotPasswordPage() {
  return (
    <main id="main" lang="ru" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <Link href="/" className="text-xl font-bold text-brand-strong">
        Meder
      </Link>
      <h1 className="mt-6 text-2xl font-bold">Забыли пароль?</h1>
      <p className="mt-2 text-muted">
        Введите email, с которым регистрировались. Мы пришлём ссылку, по которой
        можно задать новый пароль.
      </p>
      <div className="mt-6">
        <ForgotForm />
      </div>
      <p className="mt-6">
        <Link href="/login" className="font-semibold text-brand-strong underline underline-offset-4">
          ← Назад ко входу
        </Link>
      </p>
    </main>
  );
}
