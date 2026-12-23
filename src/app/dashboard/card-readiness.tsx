import type { ownerTranslator } from "@/lib/i18n/owner-text";
import type { reviewCard } from "@/lib/meder-check";
import { formatAstana } from "@/lib/time";
import { CardRow } from "./card-row";

export function CardReadiness({ id, view, t }: {
  id: string;
  /** null — получатели Telegram не загрузились, и результат проверки неизвестен. */
  view: ReturnType<typeof reviewCard>["view"] | null;
  t: ReturnType<typeof ownerTranslator>;
}) {
  const label = !view ? t("Не удалось загрузить")
    : view.completed
      ? `${view.telegram === "skipped" ? t("Проверено без Telegram") : t("Проверка пройдена")} · ${formatAstana(view.completed)}`
      : `${view.changed ? t("Повторить проверку") : view.step === 1 ? t("Проверить карточку") : t("Продолжить проверку")} · ${t("Шаг {0} из 3", view.step)}`;
  return (
    <CardRow href={`/dashboard/cards/${id}/check`} className="card-readiness" module="Meder Check"
      icon={view?.completed ? "check" : "shield"} title={t("Проверка")}>{label}</CardRow>
  );
}
