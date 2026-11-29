import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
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
      <SiteHeader />

      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="font-display text-3xl text-ink sm:text-4xl">{t.heading}</h1>
        <p className="mt-5 rounded-2xl border-[1.5px] border-accent/25 bg-brand-soft p-5 text-lg font-medium text-ink">
          {t.lead}
        </p>

        <div className="mt-8 space-y-6 text-base sm:text-lg">
          {t.sections.map((section) => (
            <section key={section.title} className="sticker-card p-5 sm:p-6">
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
                      {item.lead ? <strong className="font-bold text-ink">{item.lead} </strong> : null}
                      {item.text}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
