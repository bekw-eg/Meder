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
    <section aria-labelledby={headingId} className="sticker-card space-y-3 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={headingId} className="font-display text-base text-ink sm:text-lg">
          Быстрый старт по шаблону
        </h2>
        <span className="text-xs font-medium text-muted">Необязательно — можно заполнить вручную</span>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {CARD_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => onApply(tpl)}
            className="flex min-h-14 cursor-pointer flex-col items-start justify-between rounded-xl border-[1.5px] border-rule bg-paper px-3.5 py-2.5 text-left transition-colors hover:border-accent hover:bg-brand-soft"
          >
            <span className="text-sm font-bold text-ink">{tpl.label}</span>
            <span className="mt-1 text-xs font-medium leading-snug text-muted">{tpl.description}</span>
          </button>
        ))}
      </div>
      {appliedTemplate ? (
        <p role="status" className="text-sm font-semibold text-accent-deep">
          Применён шаблон «{appliedTemplate}» — отредактируйте формулировки под вашего ребёнка.
        </p>
      ) : null}
    </section>
  );
}
