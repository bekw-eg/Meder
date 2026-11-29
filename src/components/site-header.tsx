import Link from "next/link";
import { getDict } from "@/lib/i18n/server";
import { LanguageSwitcher } from "./language-switcher";

export async function SiteHeader({
  action,
  showLanguage = true,
}: {
  action?: { href: string; label: string } | null;
  showLanguage?: boolean;
}) {
  const { dict } = await getDict();
  const resolvedAction = action === undefined ? { href: "/login", label: dict.common.login } : action;

  return (
    <header className="surface-dark bg-ink text-paper">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-6 sm:py-2.5">
        <Link
          href="/"
          className="font-display inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-1 text-lg font-extrabold tracking-tight text-paper transition-colors hover:text-paper/85 sm:text-xl"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 shrink-0 text-accent-2 sm:size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 21s-7-3.8-7-10V5.5L12 3l7 2.5V11c0 6.2-7 10-7 10z" />
            <path d="M12 8.5v5M9.5 11h5" />
          </svg>
          <span>Meder</span>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {showLanguage ? <LanguageSwitcher surface="dark" /> : null}
          {resolvedAction ? (
            <Link
              href={resolvedAction.href}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-paper/25 bg-paper/10 px-3 text-sm font-bold text-paper transition-colors hover:bg-paper/20 sm:px-4"
            >
              <span>{resolvedAction.label}</span>
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}
