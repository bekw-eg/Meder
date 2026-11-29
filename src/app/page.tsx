import Link from "next/link";
import { PhoneIcon, ShieldIcon } from "@/app/c/[code]/icons";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui";
import { siteUrl } from "@/lib/env";
import { getDict } from "@/lib/i18n/server";
import { qrSvg } from "@/lib/qr";

export default async function Home() {
  const { locale, dict } = await getDict();
  const t = dict.landing;
  const demoQrSvg = await qrSvg(`${siteUrl()}/demo`);

  return (
    <>
      <SiteHeader />

      <main id="main" className="flex-1">
        {/* Hero Stage: mobile-first copy + CTA above the fold, real phone card preview + live QR */}
        <section className="mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-12 lg:py-16">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12">
            {/* Hero Copy & Primary Control Pair (First on mobile) */}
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

              {locale !== "ru" ? (
                <p className="mt-4 text-sm font-medium text-muted">{dict.common.dashboardRuOnly}</p>
              ) : null}
            </div>

            {/* Product Visual: Open Emergency Card Preview + Scannable Demo QR */}
            <div className="order-2 mx-auto w-full max-w-md space-y-4">
              <div
                aria-hidden="true"
                className="rounded-3xl border-[1.5px] border-line bg-surface p-4 shadow-md sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-rule bg-paper px-3 py-1 text-xs font-semibold text-ink-2">
                    <span aria-hidden="true" className="size-2 rounded-full bg-danger" />
                    <span>{t.heroPreview.statusBadge}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-paper px-3 py-1 text-xs font-semibold text-muted">
                    <ShieldIcon className="size-3.5 shrink-0 text-ink-2" />
                    <span>{t.heroPreview.medicPinBadge}</span>
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-3.5 border-b border-rule pb-4">
                  <span className="font-display inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-paper-2 text-lg font-bold text-ink">
                    А
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold text-ink">{t.heroPreview.personName}</p>
                    <p className="text-sm font-medium text-muted">{t.heroPreview.personHint}</p>
                  </div>
                </div>

                <div className="mt-3.5 space-y-2 text-sm font-medium text-ink">
                  <div className="flex items-start gap-2.5 rounded-xl border border-rule/80 bg-paper px-3 py-2.5">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-paper-2 text-xs font-bold text-ink">
                      ✓
                    </span>
                    <span>{t.heroPreview.doItem}</span>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl border border-danger/20 border-l-[3px] border-l-danger/65 bg-surface px-3 py-2.5">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-danger-soft text-xs font-bold text-danger-strong">
                      ✕
                    </span>
                    <span>{t.heroPreview.dontItem}</span>
                  </div>
                </div>

                <div className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-full bg-danger px-4 py-2.5 text-sm font-bold text-white shadow-sm">
                  <PhoneIcon className="size-4 shrink-0" />
                  <span>{t.heroPreview.callCta}</span>
                </div>
              </div>

              <div className="sticker-card flex items-center gap-4 p-3.5 sm:p-4">
                <div
                  aria-hidden="true"
                  className="size-20 shrink-0 overflow-hidden rounded-xl border border-rule bg-white p-1.5 sm:size-24 [&>svg]:block [&>svg]:size-full"
                  dangerouslySetInnerHTML={{ __html: demoQrSvg }}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{t.heroPreview.qrCaption}</p>
                  <Link
                    href="/demo"
                    className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-accent underline decoration-accent/50 decoration-2 underline-offset-4 hover:text-accent-deep"
                  >
                    {t.heroPreview.qrAction}
                  </Link>
                </div>
              </div>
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

          <ol className="mt-8 grid gap-5 sm:grid-cols-2">
            {t.steps.map((step, i) => (
              <li key={step.title} className="sticker-card p-6">
                <span
                  aria-hidden="true"
                  className="font-display inline-flex size-10 items-center justify-center rounded-xl bg-accent text-base font-bold text-accent-ink"
                >
                  {i + 1}
                </span>
                <h3 className="font-display mt-4 text-lg text-ink sm:text-xl">{step.title}</h3>
                <p className="mt-2 text-base leading-relaxed text-ink-2">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Parent Trust FAQ Accordion */}
        <section aria-labelledby="faq" className="sticker-rule mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
          <h2 id="faq" className="font-display text-2xl text-ink sm:text-3xl">
            {t.faqTitle}
          </h2>

          <div className="mt-7 space-y-3">
            {t.faq.map((item) => (
              <details
                key={item.q}
                className="group sticker-card overflow-hidden"
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-base font-bold text-ink transition-colors hover:bg-paper sm:px-6 sm:text-lg [&::-webkit-details-marker]:hidden">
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
                <div className="border-t border-rule px-5 py-4 text-base leading-relaxed text-ink-2 sm:px-6">
                  {item.a}
                </div>
              </details>
            ))}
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

      <SiteFooter />
    </>
  );
}
