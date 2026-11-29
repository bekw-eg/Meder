import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { signOut } from "../login/actions";

export const metadata: Metadata = {
  title: { default: "Кабинет", template: "%s · Meder" },
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const { user } = await requireUser();

  return (
    <div lang="ru" className="contents">
      <header className="bg-ink text-paper">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/dashboard" className="font-display text-xl tracking-wide text-paper sm:text-2xl">
            MEDER
          </Link>
          <nav aria-label="Кабинет" className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard" className="sticker-btn sticker-btn-dark-nav min-h-10 px-4 py-1.5 text-sm">
              Карточки
            </Link>
            <Link href="/dashboard/telegram" className="sticker-btn sticker-btn-dark-nav min-h-10 px-4 py-1.5 text-sm">
              Telegram
            </Link>
            <Link href="/dashboard/account" className="sticker-btn sticker-btn-dark-nav min-h-10 px-4 py-1.5 text-sm">
              Аккаунт
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="sticker-btn sticker-btn-lime min-h-10 px-4 py-1.5 text-sm font-extrabold"
              >
                Выйти
              </button>
            </form>
          </nav>
        </div>
        <p className="sr-only">Вы вошли как {user.email}</p>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  );
}
