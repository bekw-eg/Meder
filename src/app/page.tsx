import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getDict } from "@/lib/i18n/server";

export default async function Home() {
  const { locale, dict } = await getDict();
  const t = dict.landing;

  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <span className="text-xl font-bold tracking-tight text-brand-strong">Meder</span>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Link
              href="/login"
              lang="ru"
              className="inline-flex min-h-11 items-center rounded-lg px-3 font-semibold text-brand-strong underline-offset-4 hover:underline"
            >
              {dict.common.login}
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{t.title}</h1>
        <p className="mt-4 text-lg text-muted">{t.intro}</p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/login"
            className="inline-flex min-h-14 items-center justify-center rounded-xl bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-strong"
          >
            {t.create}
          </Link>
          <Link
            href="/privacy"
            className="inline-flex min-h-14 items-center justify-center rounded-xl border-2 border-brand px-6 text-lg font-semibold text-brand-strong hover:bg-brand-soft"
          >
            {t.privacyButton}
          </Link>
        </div>
        {locale !== "ru" ? <p className="mt-3 text-sm text-muted">{dict.common.dashboardRuOnly}</p> : null}

        <section aria-labelledby="how" className="mt-12">
          <h2 id="how" className="text-2xl font-bold">
            {t.howTitle}
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2">
            {t.steps.map((step, i) => (
              <li key={step.title} className="rounded-2xl border border-line bg-surface p-5">
                <span
                  aria-hidden="true"
                  className="inline-flex size-9 items-center justify-center rounded-full bg-brand text-lg font-bold text-white"
                >
                  {i + 1}
                </span>
                <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
                <p className="mt-1 text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="privacy" className="mt-12 rounded-2xl bg-brand-soft p-5">
          <h2 id="privacy" className="text-xl font-bold">
            {t.noTrackTitle}
          </h2>
          <p className="mt-2">{t.noTrackText}</p>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted">
          <span>{t.footer}</span>
          <Link href="/privacy" className="inline-flex min-h-8 items-center underline underline-offset-4">
            {t.privacyLink}
          </Link>
        </div>
      </footer>
    </>
  );
}
