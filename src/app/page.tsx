import type { CSSProperties } from "react";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ButtonLink } from "@/components/ui";
import { getDict } from "@/lib/i18n/server";

const STEP_STYLES = [
  { card: "sticker-diecut sticker-pink sticker-hover", tilt: "-1.1deg", textClass: "text-accent-ink/90" },
  { card: "sticker-diecut sticker-lime sticker-hover", tilt: "1deg", textClass: "text-ink-2" },
  { card: "sticker-diecut sticker-ink sticker-hover", tilt: "0.9deg", textClass: "text-paper/85" },
  { card: "sticker-card sticker-hover", tilt: "-0.9deg", textClass: "text-muted" },
] as const;

export default async function Home() {
  const { locale, dict } = await getDict();
  const t = dict.landing;

  return (
    <>
      <header className="bg-ink text-paper">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="font-display text-xl tracking-wide text-paper sm:text-2xl">
            MEDER
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <LanguageSwitcher surface="dark" />
            <Link
              href="/login"
              className="sticker-btn sticker-btn-dark-nav min-h-10 px-4 py-1.5 text-sm font-extrabold"
            >
              <span>{dict.common.login}</span>
              <span
                aria-hidden="true"
                className="inline-flex size-5 items-center justify-center rounded-full bg-accent-2 text-xs font-black text-ink"
              >
                →
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        {/* Hero Stage */}
        <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)] lg:gap-12">
            {/* Tilted Die-Cut QR Sticker Showcase */}
            <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
              <div
                style={{ "--tilt": "-2deg" } as CSSProperties}
                className="sticker-diecut sticker-white sticker-hover p-6 sm:p-8"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="sticker-badge bg-accent-2 text-ink">QR · 103 / 112</span>
                  <span className="font-display text-sm text-ink">MEDER</span>
                </div>

                <div className="mt-5 flex items-center justify-center rounded-[14px] border-[2.5px] border-ink bg-paper p-5">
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

                <div className="mt-5 flex items-center justify-between gap-2 border-t-2 border-dashed border-rule pt-3 text-xs font-extrabold uppercase text-muted">
                  <span>SOS · ID</span>
                  <span className="rounded-full bg-ink px-2.5 py-0.5 text-paper">70 × 70 MM</span>
                </div>
              </div>

              <div
                style={{ "--tilt": "6deg" } as CSSProperties}
                className="sticker-badge sticker-pink pointer-events-none absolute -right-2 -top-4 border-[3px] border-white px-4 py-1.5 text-sm font-extrabold uppercase text-accent-ink shadow-[0_0_0_2px_var(--color-ink),4px_5px_0_var(--color-ink)] sm:-right-4"
              >
                QR · MEDER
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

              {locale !== "ru" ? <p className="mt-4 text-sm font-semibold text-muted">{dict.common.dashboardRuOnly}</p> : null}
            </div>
          </div>
        </section>

        {/* How It Works Bento Grid */}
        <section aria-labelledby="how" className="sticker-rule mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="how" className="font-display text-2xl text-ink sm:text-4xl">
              {t.howTitle}
            </h2>
          </div>

          <ol className="mt-9 grid gap-7 sm:grid-cols-2">
            {t.steps.map((step, i) => {
              const style = STEP_STYLES[i % STEP_STYLES.length];
              return (
                <li
                  key={step.title}
                  style={{ "--tilt": style.tilt, "--i": i } as CSSProperties}
                  className={`${style.card} sticker-pop relative p-6 pt-8`}
                >
                  <span
                    aria-hidden="true"
                    className="font-display inline-flex size-12 items-center justify-center rounded-full border-[2.5px] border-ink bg-accent-2 text-lg text-ink shadow-[3px_3px_0_var(--color-ink)]"
                  >
                    {i + 1}
                  </span>
                  <h3 className="font-display mt-4 text-lg sm:text-xl">{step.title}</h3>
                  <p className={`mt-2 text-base font-medium ${style.textClass}`}>{step.text}</p>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Dark Ink Statement Band */}
        <section aria-labelledby="privacy" className="surface-dark bg-ink py-12 text-paper sm:py-16">
          <div className="mx-auto grid max-w-5xl items-center gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <h2 id="privacy" className="font-display text-2xl text-paper sm:text-4xl">
                {t.noTrackTitle}
              </h2>
              <p className="mt-3 max-w-2xl text-lg text-paper/85">{t.noTrackText}</p>
            </div>
            <div className="justify-self-start lg:justify-self-end">
              <Link
                href="/privacy"
                style={{ "--tilt": "2.5deg" } as CSSProperties}
                className="sticker-btn sticker-btn-lime px-6 py-3 text-base font-extrabold"
              >
                {t.privacyLink}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-paper">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
          <div className="mb-8 flex items-center justify-between gap-4">
            <span
              style={{ "--tilt": "-2deg" } as CSSProperties}
              className="sticker-diecut sticker-pink sticker-hover font-display inline-flex -rotate-2 items-center rounded-full px-6 py-2.5 text-lg text-accent-ink sm:text-xl"
            >
              MEDER
            </span>
          </div>
          <div className="sticker-rule flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-5 text-sm font-semibold text-muted">
            <span>{t.footer}</span>
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center font-bold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
            >
              {t.privacyLink}
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
