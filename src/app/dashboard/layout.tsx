import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { signOut } from "../login/actions";

export const metadata: Metadata = {
  title: { default: "Кабинет", template: "%s · Meder" },
};

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { user } = await requireUser();

  return (
    <div lang="ru" className="contents">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/dashboard" className="text-xl font-bold text-brand-strong">
            Meder
          </Link>
          <nav aria-label="Кабинет" className="flex flex-wrap items-center gap-1">
            <Link href="/dashboard" className="rounded-lg px-3 py-2 font-semibold hover:bg-surface">
              Карточки
            </Link>
            <Link href="/dashboard/telegram" className="rounded-lg px-3 py-2 font-semibold hover:bg-surface">
              Telegram
            </Link>
            <Link href="/dashboard/account" className="rounded-lg px-3 py-2 font-semibold hover:bg-surface">
              Аккаунт
            </Link>
            <form action={signOut}>
              <button type="submit" className="rounded-lg px-3 py-2 font-semibold text-muted hover:bg-surface hover:text-ink">
                Выйти
              </button>
            </form>
          </nav>
        </div>
        <p className="sr-only">Вы вошли как {user.email}</p>
      </header>
      <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        {children}
      </main>
    </div>
  );
}
