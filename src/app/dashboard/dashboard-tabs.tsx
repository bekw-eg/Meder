"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Разделы кабинета одним сегментированным переключателем — в том же стиле,
 * что и выбор языка RU / KK / EN в шапке сайта. Активный раздел подсвечен
 * и помечен aria-current="page".
 */
const TABS: { href: string; label: string; match: (path: string) => boolean; icon: ReactNode }[] = [
  {
    href: "/dashboard",
    label: "Карточки",
    match: (path) => path === "/dashboard" || path.startsWith("/dashboard/cards"),
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <circle cx="9" cy="11" r="2" />
        <path d="M6.5 16c.6-1.3 1.5-2 2.5-2s1.9.7 2.5 2M14.5 10h3.5M14.5 13.5h2.5" />
      </>
    ),
  },
  {
    href: "/dashboard/telegram",
    label: "Telegram",
    match: (path) => path.startsWith("/dashboard/telegram"),
    icon: <path d="M21 4 3 11l6.5 2.2L18 7.5l-6.3 7.1V20l3.4-3.6L19 19.5z" />,
  },
  {
    href: "/dashboard/account",
    label: "Аккаунт",
    match: (path) => path.startsWith("/dashboard/account"),
    icon: (
      <>
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5 20c1-3.6 3.7-5.5 7-5.5s6 1.9 7 5.5" />
      </>
    ),
  },
];

export function DashboardTabs({ className = "" }: { className?: string }) {
  const t = useOwnerTranslator();
  const pathname = usePathname();

  return (
    <nav aria-label={t("Разделы кабинета")} className={className}>
      <ul className="flex w-full items-center rounded-full border border-paper/20 bg-paper/10 p-0.5 sm:w-auto">
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          return (
            <li key={tab.href} className="flex flex-1 sm:flex-none">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-bold transition-colors sm:px-4 ${
                  active ? "bg-surface text-ink shadow-xs" : "text-paper/80 hover:bg-paper/15 hover:text-paper"
                }`}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className={`hidden size-4 shrink-0 min-[380px]:block ${active ? "text-accent" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {tab.icon}
                </svg>
                {t(tab.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
