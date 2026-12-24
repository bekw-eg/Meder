import { getOwnerTranslator } from "@/lib/i18n/server";
import Link from "next/link";
import type { requireUser } from "@/lib/auth";
import { formatAstana, isoDaysAgo } from "@/lib/time";
import { LoadError } from "./load-error";

const DAYS = 7;

const REASONS: Record<string, string> = {
  expired: "Telegram не принял сообщение за 30 минут",
  blocked: "чат недоступен (бот заблокирован или чат удалён) — этот получатель отключён",
  undecryptable: "внутренняя ошибка сервера",
};

/**
 * Предупреждение в кабинете: уведомления последних дней, которые не дошли.
 * Без него родитель думал бы, что всё работает, а экстренный доступ без кода
 * мог тихо отключиться из-за заблокированного бота.
 */
export async function UndeliveredNotice({
  supabase,
  showTelegramLink = true,
}: {
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"];
  showTelegramLink?: boolean;
}) {
  const t = await getOwnerTranslator();
  const since = isoDaysAgo(DAYS);
  const { data, error } = await supabase
    .from("telegram_undelivered")
    .select("reason, recipient_label, created_at")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return <LoadError>{t("Не удалось проверить, все ли уведомления дошли.")}</LoadError>;
  if (data.length === 0) return null;

  const groups = new Map<string, { count: number; last: string }>();
  for (const row of data) {
    const who = row.recipient_label ? t("Получатель «{0}»", row.recipient_label) : t("Ваш чат");
    const key = `${who}: ${t(REASONS[row.reason] ?? row.reason)}`;
    const group = groups.get(key);
    if (group) group.count += 1;
    else groups.set(key, { count: 1, last: row.created_at });
  }

  return (
    <section
      role="alert"
      aria-labelledby="undelivered-title"
      className="rounded-2xl border-2 border-danger/40 bg-danger-soft p-5 text-ink"
    >
      <h2 id="undelivered-title" className="font-display text-lg font-bold text-danger-strong sm:text-xl">{t("Не все уведомления дошли")}</h2>
      <p className="mt-1 text-sm font-medium text-ink-2">{t("Недоставленных уведомлений за") + " "}{DAYS}{" " + t("дней:") + " "}{data.length >= 50 ? "50+" : data.length}{t(". События при этом записаны в журнал открытий ниже.")}</p>
      <ul className="mt-3 space-y-1.5 text-sm font-semibold">
        {[...groups].map(([key, group]) => (
          <li key={key}>
            {key} — {group.count}{" " + t("шт., последнее") + " "}{formatAstana(group.last)}{" " + t("(Астана)")}</li>
        ))}
      </ul>
      {showTelegramLink ? (
        <Link href="/dashboard/telegram" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-accent-deep underline">{t("Проверить Telegram и отправить тестовое сообщение")}</Link>
      ) : null}
    </section>
  );
}
