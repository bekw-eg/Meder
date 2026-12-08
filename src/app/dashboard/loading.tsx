import { getOwnerTranslator } from "@/lib/i18n/server";

export default async function DashboardLoading() {
  const t = await getOwnerTranslator();
  return (
    <div className="space-y-12" role="status" aria-busy="true" aria-label={t("Загрузка кабинета")}>
      <span className="sr-only">{t("Загружаем раздел кабинета…")}</span>

      <section aria-hidden="true">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="h-9 w-48 animate-pulse rounded-xl bg-paper-2" />
          <div className="h-12 w-48 animate-pulse rounded-full bg-paper-2" />
        </div>

        <div className="mt-7 grid gap-6 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="sticker-card flex flex-col justify-between p-5 sm:p-6">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="h-7 w-40 animate-pulse rounded-xl bg-paper-2" />
                  <div className="h-6 w-24 animate-pulse rounded-full bg-paper-2" />
                </div>
                <div className="mt-3 h-4 w-44 animate-pulse rounded-xl bg-paper-2" />
              </div>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <div className="h-11 w-36 animate-pulse rounded-full bg-paper-2" />
                <div className="h-11 w-28 animate-pulse rounded-full bg-paper-2" />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section aria-hidden="true" className="sticker-rule pt-8">
        <div className="h-8 w-52 animate-pulse rounded-xl bg-paper-2" />
        <div className="mt-2 h-4 w-72 animate-pulse rounded-xl bg-paper-2" />
        <div className="sticker-card mt-5 space-y-3 p-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-paper-2" />
          ))}
        </div>
      </section>
    </div>
  );
}
