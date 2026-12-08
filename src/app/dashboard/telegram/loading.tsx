import { getOwnerTranslator } from "@/lib/i18n/server";

export default async function TelegramLoading() {
  const t = await getOwnerTranslator();
  return (
    <div className="max-w-2xl space-y-5" role="status" aria-busy="true">
      <h1 className="font-display text-2xl text-ink sm:text-3xl">{t("Уведомления в Telegram")}</h1>
      <p className="text-sm font-medium text-muted">{t("Загружаем раздел кабинета…")}</p>
    </div>
  );
}
