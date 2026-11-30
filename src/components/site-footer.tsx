import Link from "next/link";
import { getDict } from "@/lib/i18n/server";

// TODO: указать реальный email поддержки, когда он будет заведён.
const SUPPORT_EMAIL: string | null = null;

export async function SiteFooter({ showLogin = true }: { showLogin?: boolean } = {}) {
  const { dict } = await getDict();
  const t = dict.landing;
  const navLinkClass =
    "inline-flex min-h-11 items-center font-semibold text-ink-2 transition-colors hover:text-accent";

  return (
    <footer className="border-t border-rule bg-paper">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <Link
            href="/"
            className="font-display inline-flex min-h-11 items-center text-lg font-extrabold tracking-tight text-ink transition-colors hover:text-accent sm:text-xl"
          >
            Meder
          </Link>

          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {showLogin ? (
              <Link href="/login?mode=signup" className={navLinkClass}>
                {t.create}
              </Link>
            ) : null}
            <Link href="/demo" className={navLinkClass}>
              {t.demoButton}
            </Link>
            <Link href="/privacy" className={navLinkClass}>
              {t.privacyLink}
            </Link>
            {showLogin ? (
              <Link href="/login" className={navLinkClass}>
                {dict.common.login}
              </Link>
            ) : null}
          </nav>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm font-medium text-muted">
          <p>{t.footer}</p>
          {SUPPORT_EMAIL ? (
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-ink-2 transition-colors hover:text-accent">
              {SUPPORT_EMAIL}
            </a>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
