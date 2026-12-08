"use client";

import { useOwnerLocale, useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { getCardTemplates, type CardTemplate } from "@/lib/card-templates";

export function TemplatesPicker({
  headingId,
  appliedTemplate,
  onApply,
}: {
  headingId: string;
  appliedTemplate: string | null;
  onApply: (tpl: CardTemplate) => void;
}) {
  const t = useOwnerTranslator();
  const locale = useOwnerLocale();
  return (
    <section aria-labelledby={headingId} className="flex flex-wrap items-center gap-2">
      <span id={headingId} className="mr-1 text-sm font-bold text-muted">{t("Заполнить по шаблону:")}</span>
      {getCardTemplates(locale).map((tpl) => (
        <button
          key={tpl.id}
          type="button"
          onClick={() => onApply(tpl)}
          className="sticker-btn sticker-btn-secondary min-h-9 px-3.5 py-1.5 text-xs sm:text-sm"
        >
          {tpl.label}
        </button>
      ))}
      {appliedTemplate ? (
        <span role="status" className="w-full pt-1 text-xs font-semibold text-accent-deep">
          {t("Подставлен шаблон «")}{appliedTemplate}{t("». Это общие правила первой помощи — проверьте текст и согласуйте его с лечащим врачом.")}
        </span>
      ) : null}
    </section>
  );
}
