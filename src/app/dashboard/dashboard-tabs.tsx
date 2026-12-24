"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/layout";
import type { ReactNode } from "react";

const TABS: { href: string; label: string; match: (path: string) => boolean; icon: ReactNode }[] = [
  {
    href: "/dashboard",
    label: "Карточки",
    match: (path) => path === "/dashboard" || path.startsWith("/dashboard/cards") || path.startsWith("/dashboard/family"),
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
    href: "/dashboard/help",
    label: "Помощь",
    match: (path) => path.startsWith("/dashboard/help"),
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.8v.1" />
      </>
    ),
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

export function DashboardTabs() {
  const t = useOwnerTranslator();
  const pathname = usePathname();

  return (
    <BottomNav aria-label={t("Разделы кабинета")}>
      <ul>
        {TABS.map((tab) => {
          const active = tab.match(pathname);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-5 shrink-0"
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
    </BottomNav>
  );
}
