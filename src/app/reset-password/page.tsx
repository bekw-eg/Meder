import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { NewPasswordForm } from "./new-password-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Новый пароль" };

export default async function ResetPasswordPage() {
  // Сюда попадают по ссылке из письма: сессия уже создана. Без неё — на вход.
  await requireUser();

  return (
    <main id="main" lang="ru" className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <Link href="/" className="text-xl font-bold text-brand-strong">
        Meder
      </Link>
      <h1 className="mt-6 text-2xl font-bold">Новый пароль</h1>
      <p className="mt-2 text-muted">Придумайте пароль, которым будете входить в кабинет. Минимум 8 символов.</p>
      <div className="mt-6">
        <NewPasswordForm />
      </div>
    </main>
  );
}
