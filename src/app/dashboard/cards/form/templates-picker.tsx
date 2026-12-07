"use client";

import { CARD_TEMPLATES, type CardTemplate } from "@/lib/card-templates";

export function TemplatesPicker({
  headingId,
  appliedTemplate,
  onApply,
}: {
  headingId: string;
  appliedTemplate: string | null;
  onApply: (tpl: CardTemplate) => void;
}) {
  return (
    <section aria-labelledby={headingId} className="flex flex-wrap items-center gap-2">
      <span id={headingId} className="mr-1 text-sm font-bold text-muted">
        Заполнить по шаблону:
      </span>
      {CARD_TEMPLATES.map((tpl) => (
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
          Подставлен шаблон «{appliedTemplate}». Это общие правила первой помощи — проверьте текст и согласуйте его с лечащим врачом.
        </span>
      ) : null}
    </section>
  );
}
