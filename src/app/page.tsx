import Link from "next/link";
import { PhoneIcon, ShieldIcon } from "@/app/c/[code]/icons";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Alert, ButtonLink } from "@/components/ui";
import { siteUrl } from "@/lib/env";
import { getDict } from "@/lib/i18n/server";
import { qrSvg } from "@/lib/qr";

export default async function Home({ searchParams }: PageProps<"/">) {
  const [{ locale, dict }, params] = await Promise.all([getDict(), searchParams]);
  const t = dict.landing;
  const demoQrSvg = await qrSvg(`${siteUrl()}/demo`);
  const previewInitial = Array.from(t.heroPreview.personName.trim())[0] ?? "M";
  const accountDeleted = params.account === "deleted";

  return (
    <>
      <SiteHeader />

      <main id="main" className="flex-1">
        {accountDeleted ? (
          <div className="mx-auto max-w-5xl px-4 pt-6 sm:px-6">
            <Alert tone="success">{dict.common.accountDeleted}</Alert>
          </div>
        ) : null}
        {/* Hero Stage: mobile-first copy + CTA above the fold, clickable phone card preview + desktop QR */}
        <section className="mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-12 lg:py-16">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12">
            {/* Hero Copy & Primary Control Pair */}
            <div className="order-1 min-w-0">
              <h1 className="font-display text-[1.75rem] leading-[1.14] text-ink sm:text-4xl lg:text-[2.65rem]">
                {t.title}
              </h1>
              <p className="mt-3.5 max-w-xl text-base leading-relaxed text-ink-2 sm:mt-4 sm:text-lg">
                {t.intro}
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:mt-7 sm:flex-row sm:flex-wrap">
                <ButtonLink href="/login?mode=signup" variant="primary" className="min-h-13 px-6 text-base sm:text-lg">
                  {t.create}
                </ButtonLink>
                <ButtonLink href="/demo" variant="secondary" className="min-h-13 px-6 text-base sm:text-lg">
                  {t.demoButton}
                </ButtonLink>
              </div>

              <p className="mt-3.5 text-sm font-medium text-muted">{t.reassurance}</p>

              {locale !== "ru" ? (
                <p className="mt-2 text-sm font-medium text-muted">{dict.common.dashboardRuOnly}</p>
              ) : null}
            </div>

            {/* Product Visual: Clickable Phone Screen Preview + Desktop-Only Scannable Demo QR */}
            <div className="order-2 mx-auto w-full max-w-md space-y-4">
              <Link
                href="/demo"
                className="group block rounded-2xl border-[1.5px] border-line bg-surface p-4 transition-[transform,border-color,box-shadow] duration-150 hover:border-accent/60 hover:shadow-[var(--shadow-overlay)] motion-safe:hover:-translate-y-0.5 sm:p-5"
              >
                <div aria-hidden="true" className="mx-auto mb-3.5 h-1.5 w-14 rounded-full bg-rule" />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-rule bg-paper px-3 py-1 text-xs font-semibold text-ink-2">
                    <span aria-hidden="true" className="size-2 rounded-full bg-danger" />
                    <span>{t.heroPreview.statusBadge}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-paper px-3 py-1 text-xs font-semibold text-muted">
                    <ShieldIcon className="size-3.5 shrink-0 text-ink-2" />
                    <span>{t.heroPreview.medicBadge}</span>
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3.5 border-b border-rule pb-4">
                  <span
                    aria-hidden="true"
                    className="font-display inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-paper-2 text-lg font-bold text-ink"
                  >
                    {previewInitial}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold text-ink">{t.heroPreview.personName}</p>
                    <p className="text-sm font-medium text-muted">{t.heroPreview.personHint}</p>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-center gap-2 rounded-full border border-danger/25 bg-danger-soft px-3.5 py-2 text-sm font-bold text-danger-strong">
                  <PhoneIcon className="size-4 shrink-0" />
                  <span className="truncate">{t.heroPreview.callCta}</span>
                </div>

                <div className="mt-3 space-y-2 text-sm font-medium text-ink">
                  <div className="flex items-start gap-2.5 rounded-xl border border-rule/80 bg-paper px-3 py-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-paper-2 text-xs font-bold text-ink"
                    >
                      ✓
                    </span>
                    <span>{t.heroPreview.doItem}</span>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft/40 px-3 py-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-danger-soft text-xs font-bold text-danger-strong"
                    >
                      ✕
                    </span>
                    <span>{t.heroPreview.dontItem}</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-rule pt-3 text-sm font-bold text-accent transition-colors group-hover:text-accent-deep">
                  <span>{t.heroPreview.openLabel}</span>
                  <span aria-hidden="true" className="transition-transform duration-150 motion-safe:group-hover:translate-x-0.5">
                    →
                  </span>
                </div>
              </Link>

              <div className="sticker-card hidden items-center gap-4 p-4 lg:flex">
                <div
                  aria-hidden="true"
                  className="size-24 shrink-0 overflow-hidden rounded-xl border border-rule bg-white p-1.5 [&>svg]:block [&>svg]:size-full"
                  dangerouslySetInnerHTML={{ __html: demoQrSvg }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{t.heroPreview.qrCaption}</p>
                  <p className="mt-1 text-xs font-medium text-muted">{t.heroPreview.qrHint}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section aria-labelledby="how" className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="border-t border-rule py-12 sm:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="how" className="font-display text-2xl text-ink sm:text-3xl">
                {t.howTitle}
              </h2>
            </div>

            <ol className="mt-8 grid gap-5 sm:grid-cols-2">
              {t.steps.map((step, i) => (
                <li key={step.title} className="sticker-card flex flex-col p-6">
                  <span aria-hidden="true" className="font-display text-sm font-bold tracking-wider text-accent">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="font-display mt-3 text-lg text-ink sm:text-xl">{step.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-ink-2">{step.text}</p>

                  {i === 1 ? (
                    <div
                      aria-hidden="true"
                      className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-line bg-paper px-3 py-2.5"
                    >
                      <div
                        className="size-11 shrink-0 overflow-hidden rounded-xl border border-rule bg-white p-1 [&>svg]:block [&>svg]:size-full"
                        dangerouslySetInnerHTML={{ __html: demoQrSvg }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink">Meder · {t.stepPreviews.stickerTitle}</p>
                        <p className="mt-0.5 text-xs font-medium text-muted">{t.stepPreviews.stickerCaption}</p>
                      </div>
                    </div>
                  ) : null}

                  {i === 3 ? (
                    <div
                      aria-hidden="true"
                      className="mt-4 rounded-xl border border-rule bg-paper px-3.5 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-accent">{t.stepPreviews.tgSender}</span>
                        <span className="text-muted">{t.stepPreviews.tgTime}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-ink">{t.stepPreviews.tgTitle}</p>
                      <p className="mt-0.5 text-xs text-muted">{t.stepPreviews.tgMeta}</p>
                    </div>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Parent Trust FAQ Accordion */}
        <section aria-labelledby="faq" className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="border-t border-rule py-12 sm:py-16">
            <h2 id="faq" className="font-display text-2xl text-ink sm:text-3xl">
              {t.faqTitle}
            </h2>

            <div className="sticker-card mt-7 divide-y divide-rule overflow-hidden">
              {t.faq.map((item) => (
                <details key={item.q} className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-base font-bold text-ink transition-colors duration-150 hover:bg-paper focus-visible:outline-offset-[-3px] group-open:bg-paper/60 sm:px-6 sm:text-lg [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="size-5 shrink-0 text-muted transition-transform duration-150 group-open:rotate-180"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </summary>
                  <div className="faq-answer px-5 pb-5 pt-2.5 text-base leading-relaxed text-ink-2 sm:px-6">
                    {item.a}
                  </div>
                </details>
              ))}
            </div>
          </div>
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
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 justify-self-start lg:justify-self-end">
              <Link
                href="/login?mode=signup"
                className="sticker-btn min-h-12 border-[1.5px] border-surface bg-surface px-6 py-3 text-base font-bold text-ink hover:border-paper-2 hover:bg-paper-2 motion-safe:hover:-translate-y-px"
              >
                {t.create}
              </Link>
              <Link
                href="/privacy"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-paper/85 underline decoration-paper/45 underline-offset-4 transition-colors hover:text-paper hover:decoration-paper sm:text-base"
              >
                {t.privacyLink}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
