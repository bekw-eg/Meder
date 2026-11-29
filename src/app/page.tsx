import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ButtonLink } from "@/components/ui";
import { getDict } from "@/lib/i18n/server";

export default async function Home() {
  const { locale, dict } = await getDict();
  const t = dict.landing;

  return (
    <>
      <header className="bg-ink text-paper">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="font-display text-xl tracking-tight text-paper sm:text-2xl">
            Meder
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <LanguageSwitcher surface="dark" />
            <Link
              href="/login"
              className="sticker-btn sticker-btn-dark-nav min-h-10 px-4 py-1.5 text-sm font-bold"
            >
              <span>{dict.common.login}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        {/* Hero Stage */}
        <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)] lg:gap-12">
            {/* QR Showcase */}
            <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
              <div className="sticker-card p-6 sm:p-8">
                <div className="flex items-center justify-between gap-2">
                  <span className="sticker-badge bg-brand-soft text-ink">QR · 103 / 112</span>
                  <span className="font-display text-sm text-ink">Meder</span>
                </div>

                <div className="mt-5 flex items-center justify-center rounded-2xl border border-rule bg-paper p-5">
                  <svg viewBox="0 0 120 120" className="size-40 text-ink sm:size-44" fill="currentColor">
                    <rect x="6" y="6" width="36" height="36" rx="5" fill="none" stroke="currentColor" strokeWidth="7" />
                    <rect x="17" y="17" width="14" height="14" rx="2" />
                    <rect x="78" y="6" width="36" height="36" rx="5" fill="none" stroke="currentColor" strokeWidth="7" />
                    <rect x="89" y="17" width="14" height="14" rx="2" />
                    <rect x="6" y="78" width="36" height="36" rx="5" fill="none" stroke="currentColor" strokeWidth="7" />
                    <rect x="17" y="89" width="14" height="14" rx="2" />
                    <rect x="52" y="10" width="10" height="10" rx="2" />
                    <rect x="52" y="28" width="16" height="10" rx="2" />
                    <rect x="10" y="52" width="14" height="10" rx="2" />
                    <rect x="34" y="52" width="10" height="14" rx="2" />
                    <rect x="52" y="48" width="16" height="16" rx="3" className="text-accent" />
                    <rect x="78" y="52" width="12" height="10" rx="2" />
                    <rect x="98" y="52" width="14" height="16" rx="2" />
                    <rect x="52" y="74" width="10" height="14" rx="2" />
                    <rect x="70" y="74" width="16" height="10" rx="2" />
                    <rect x="96" y="78" width="16" height="14" rx="2" />
                    <rect x="52" y="96" width="18" height="14" rx="2" />
                    <rect x="78" y="96" width="12" height="14" rx="2" />
                    <rect x="98" y="100" width="14" height="10" rx="2" />
                  </svg>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-rule pt-3 text-xs font-bold uppercase text-muted">
                  <span>SOS · ID</span>
                  <span className="rounded-full bg-ink px-2.5 py-0.5 text-paper">70 × 70 MM</span>
                </div>
              </div>
            </div>

            {/* Hero Copy & Primary Control Pair */}
            <div className="min-w-0">
              <h1 className="font-display text-3xl text-ink sm:text-4xl lg:text-[2.65rem]">{t.title}</h1>
              <p className="mt-4 max-w-xl text-lg text-ink-2">{t.intro}</p>

              <div className="mt-7 flex flex-col gap-3.5 sm:flex-row sm:flex-wrap">
                <ButtonLink href="/login" variant="primary" className="min-h-14 px-7 text-lg">
                  {t.create}
                </ButtonLink>
                <ButtonLink href="/privacy" variant="secondary" className="min-h-14 px-7 text-lg">
                  {t.privacyButton}
                </ButtonLink>
              </div>

              {locale !== "ru" ? <p className="mt-4 text-sm font-medium text-muted">{dict.common.dashboardRuOnly}</p> : null}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section aria-labelledby="how" className="sticker-rule mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="how" className="font-display text-2xl text-ink sm:text-3xl">
              {t.howTitle}
            </h2>
          </div>

          <ol className="mt-8 grid gap-6 sm:grid-cols-2">
            {t.steps.map((step, i) => (
              <li key={step.title} className="sticker-card p-6">
                <span
                  aria-hidden="true"
                  className="font-display inline-flex size-10 items-center justify-center rounded-xl bg-accent text-base font-bold text-accent-ink"
                >
                  {i + 1}
                </span>
                <h3 className="font-display mt-4 text-lg text-ink sm:text-xl">{step.title}</h3>
                <p className="mt-2 text-base text-ink-2">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Dark Ink Statement Band */}
        <section aria-labelledby="privacy" className="surface-dark bg-ink py-12 text-paper sm:py-16">
          <div className="mx-auto grid max-w-5xl items-center gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <h2 id="privacy" className="font-display text-2xl text-paper sm:text-3xl">
                {t.noTrackTitle}
              </h2>
              <p className="mt-3 max-w-2xl text-lg text-paper/85">{t.noTrackText}</p>
            </div>
            <div className="justify-self-start lg:justify-self-end">
              <Link
                href="/privacy"
                className="sticker-btn sticker-btn-lime px-6 py-3 text-base font-bold"
              >
                {t.privacyLink}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-paper">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
          <div className="mb-6 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="font-display inline-flex min-h-11 items-center text-lg font-bold text-ink hover:text-accent sm:text-xl"
            >
              Meder
            </Link>
          </div>
          <div className="sticker-rule flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-5 text-sm font-medium text-muted">
            <span>{t.footer}</span>
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-accent/60 decoration-2 underline-offset-4 hover:text-accent"
            >
              {t.privacyLink}
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
