import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import type { ownerTranslator } from "@/lib/i18n/owner-text";
import type { reviewCard } from "@/lib/meder-check";
import { formatAstana } from "@/lib/time";

export function CardReadiness({ id, view, t }: {
  id: string;
  view: ReturnType<typeof reviewCard>["view"];
  t: ReturnType<typeof ownerTranslator>;
}) {
  const label = view.completed
    ? view.telegram === "skipped" ? t("Проверено без Telegram") : t("Проверка пройдена")
    : view.changed ? t("Повторить проверку")
    : view.step === 1 ? t("Проверить карточку") : t("Продолжить проверку");
  return (
    <Link href={`/dashboard/cards/${id}/check`} className="card-readiness group block rounded-control bg-brand-soft p-3 text-accent-deep hover:bg-accent-2">
      <span className="flex items-center gap-2 font-bold">
        <Icon name={view.completed ? "check" : "shield"} /> Meder Check
        <Icon name="right" className="ml-auto size-4" />
      </span>
      <span className="mt-1 flex flex-wrap justify-between gap-x-2 text-sm">
        <span className="group-hover:underline">{label}</span>
        <span>{view.completed ? formatAstana(view.completed) : t("Шаг {0} из 3", view.step)}</span>
      </span>
    </Link>
  );
}
