"use client";

import { useEffect, useRef } from "react";
import { CRITICAL_FLAG_TYPES, telHref, type CardView, type MedicalFlagType } from "@/lib/card-view";
import { fmt, type Locale } from "@/lib/i18n";
import type { Dictionary, MedicLabels } from "@/lib/i18n/dictionaries";
import { birthDateWithAge, formatUpdatedDate } from "@/lib/i18n/format";
import { PhoneIcon } from "./icons";

export type FlagLabels = Record<MedicalFlagType, string>;

export function MedicDetails({
  view,
  locale,
  labels,
  cardLabels,
  flagLabels,
}: {
  view: CardView;
  locale: Locale;
  labels: MedicLabels;
  cardLabels: Dictionary["card"];
  flagLabels: FlagLabels;
}) {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    sectionRef.current?.focus();
  }, []);

  const birthInfo = view.birthDate
    ? fmt(labels.birthDate, { date: birthDateWithAge(locale, cardLabels, view.birthDate) })
    : view.birthYear
      ? fmt(labels.birthYear, { year: view.birthYear })
      : null;

  const updatedDate = view.updatedAt ? formatUpdatedDate(locale, view.updatedAt) : null;
  const criticalFlags = view.flags.filter((f) => CRITICAL_FLAG_TYPES.has(f.type));
  const regularFlags = view.flags.filter((f) => !CRITICAL_FLAG_TYPES.has(f.type));

  return (
    <section
      aria-labelledby="medic-title"
      className="rounded-2xl border-[1.5px] border-accent/30 bg-brand-soft/60 p-5"
      tabIndex={-1}
      ref={sectionRef}
    >
      <div className="flex items-start gap-4">
        {view.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- подписанный URL приватного бакета
          <img
            src={view.photoUrl}
            alt={fmt(cardLabels.photoAlt, { name: view.personName })}
            className="size-20 shrink-0 rounded-2xl border border-rule bg-surface object-cover"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <h2 id="medic-title" className="font-display text-xl text-ink">
            {labels.resultTitle}
          </h2>
          {birthInfo ? <p className="mt-1.5 font-bold text-ink">{birthInfo}</p> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            {view.weightKg != null ? (
              <span className="inline-flex rounded-full border border-accent/30 bg-surface px-3 py-1 text-sm font-extrabold text-ink">
                {fmt(labels.weight, { kg: view.weightKg })}
              </span>
            ) : null}
            {updatedDate ? (
              <span className="inline-flex rounded-full border border-rule bg-surface px-3 py-1 text-xs font-semibold text-muted">
                {fmt(labels.updatedAt, { date: updatedDate })}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Критические предупреждения: аллергия и кардиостимулятор всегда сверху и красным */}
      {criticalFlags.length > 0 ? (
        <div role="alert" className="mt-4 rounded-2xl border-[1.5px] border-danger/45 bg-danger-soft p-4">
          <p className="text-xs font-extrabold uppercase tracking-wide text-danger-strong">{labels.criticalTitle}</p>
          <ul className="mt-2.5 space-y-2">
            {criticalFlags.map((flag, i) => (
              <li key={`${flag.type}-${i}`} className="rounded-xl border border-danger/25 bg-surface p-3">
                <p className="font-extrabold text-danger-strong">{flagLabels[flag.type]}</p>
                {flag.note ? <p className="mt-0.5 font-medium text-ink">{flag.note}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Экстренный препарат с собой и постоянные лекарства */}
      {view.rescueMeds || view.medications ? (
        <div className="mt-4 space-y-2.5">
          {view.rescueMeds ? (
            <div className="rounded-2xl border-[1.5px] border-accent/40 bg-surface p-4">
              <p className="text-xs font-extrabold uppercase tracking-wide text-accent-deep">{labels.rescueMedsTitle}</p>
              <p className="mt-1 break-words font-bold text-ink">{view.rescueMeds}</p>
            </div>
          ) : null}
          {view.medications ? (
            <div className="sticker-card p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">{labels.medicationsTitle}</p>
              <p className="mt-1 break-words font-medium text-ink">{view.medications}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {regularFlags.length > 0 ? (
        <ul className="mt-4 space-y-2.5">
          {regularFlags.map((flag, i) => (
            <li key={`${flag.type}-${i}`} className="sticker-card p-3.5">
              <p className="font-bold text-ink">{flagLabels[flag.type]}</p>
              {flag.note ? <p className="mt-0.5 text-ink-2">{flag.note}</p> : null}
            </li>
          ))}
        </ul>
      ) : criticalFlags.length === 0 && !view.medications && !view.rescueMeds ? (
        <p className="mt-3 font-semibold">{labels.noFlags}</p>
      ) : null}

      {view.contacts.length > 0 ? (
        <>
          <h3 className="font-display mt-5 text-base text-ink">{labels.allContacts}</h3>
          <ul className="mt-2.5 space-y-2.5">
            {view.contacts.map((c, i) => (
              <li key={`${c.phone}-${i}`}>
                <a
                  href={telHref(c.phone)}
                  className="sticker-btn sticker-btn-secondary min-h-14 w-full justify-start rounded-2xl px-4 py-2.5 text-left font-bold"
                >
                  <PhoneIcon className="size-5 shrink-0" />
                  <span className="min-w-0 break-words">
                    {c.name}
                    {c.relation ? ` (${c.relation})` : ""} — {c.phone}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
