import Link from "next/link";
import { getDict } from "@/lib/i18n/server";

export async function SiteFooter({ showLogin = true }: { showLogin?: boolean } = {}) {
  const { dict } = await getDict();
  const t = dict.landing;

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
            <Link
              href="/demo"
              className="inline-flex min-h-11 items-center font-semibold text-ink hover:text-accent"
            >
              {t.demoButton}
            </Link>
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-accent/60 decoration-2 underline-offset-4 hover:text-accent"
            >
              {t.privacyLink}
            </Link>
            {showLogin ? (
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center font-semibold text-muted hover:text-ink"
              >
                {dict.common.login}
              </Link>
            ) : null}
          </nav>
        </div>

        <p className="mt-3 text-sm font-medium text-muted">{t.footer}</p>
      </div>
    </footer>
  );
}
