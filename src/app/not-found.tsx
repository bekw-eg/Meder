import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ButtonLink } from "@/components/ui";
import { getDict } from "@/lib/i18n/server";

export default async function NotFound() {
  const { dict } = await getDict();
  const t = dict.pageNotFound;

  return (
    <>
      <SiteHeader />

      <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-12 sm:px-6">
        <div className="sticker-card w-full p-6 sm:p-8">
          <p className="font-display text-sm font-bold tracking-wider text-accent">404</p>
          <h1 className="font-display mt-2 text-2xl text-ink sm:text-3xl">{t.title}</h1>
          <p className="mt-3 text-base leading-relaxed text-ink-2 sm:text-lg">{t.text}</p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <ButtonLink href="/" variant="primary" className="min-h-12 px-6">
              {t.homeCta}
            </ButtonLink>
            <ButtonLink href="/demo" variant="secondary" className="min-h-12 px-6">
              {t.demoCta}
            </ButtonLink>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
