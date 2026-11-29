import type { Metadata } from "next";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { getDict } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDict();
  return { title: dict.privacy.metaTitle };
}

export default async function PrivacyPage() {
  const { dict } = await getDict();
  const t = dict.privacy;

  return (
    <>
      <header className="bg-ink text-paper">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="font-display text-xl tracking-wide text-paper sm:text-2xl">
            MEDER
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <LanguageSwitcher surface="dark" />
            <Link
              href="/login"
              className="sticker-btn sticker-btn-dark-nav min-h-10 px-4 py-1.5 text-sm font-extrabold"
            >
              {dict.common.login}
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="font-display text-3xl text-ink sm:text-4xl">{t.heading}</h1>
        <p className="sticker-card sticker-hover mt-5 bg-accent-2/55 p-5 text-lg font-semibold text-ink">{t.lead}</p>

        <div className="mt-8 space-y-6 text-base sm:text-lg">
          {t.sections.map((section, idx) => (
            <section
              key={section.title}
              style={{ "--i": idx } as React.CSSProperties}
              className="sticker-card sticker-hover sticker-pop p-5 sm:p-6"
            >
              <h2 className="font-display text-lg text-ink sm:text-xl">{section.title}</h2>
              {section.paragraphs?.map((p) => (
                <p key={p} className="mt-3 text-ink-2">
                  {p}
                </p>
              ))}
              {section.items ? (
                <ul className="mt-3 list-disc space-y-2 pl-6 text-ink-2">
                  {section.items.map((item) => (
                    <li key={item.text}>
                      {item.lead ? <strong className="font-extrabold text-ink">{item.lead} </strong> : null}
                      {item.text}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
