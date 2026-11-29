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
    <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="inline-flex min-h-11 items-center text-xl font-bold text-brand-strong">
          Meder
        </Link>
        <LanguageSwitcher />
      </div>
      <h1 className="mt-6 text-3xl font-bold">{t.heading}</h1>
      <p className="mt-3 text-lg text-muted">{t.lead}</p>

      <div className="mt-8 space-y-8 text-lg">
        {t.sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl font-bold">{section.title}</h2>
            {section.paragraphs?.map((p) => (
              <p key={p} className="mt-2">
                {p}
              </p>
            ))}
            {section.items ? (
              <ul className="mt-2 list-disc space-y-1 pl-6">
                {section.items.map((item) => (
                  <li key={item.text}>
                    {item.lead ? <strong>{item.lead} </strong> : null}
                    {item.text}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>
    </main>
  );
}
