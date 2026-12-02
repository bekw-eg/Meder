"use client";

import type { RefObject } from "react";
import { fmt } from "@/lib/i18n";
import type { SeizureLabels } from "@/lib/i18n/dictionaries";
import { formatDuration } from "@/lib/seizure";
import { formatClock, type SeizureNoteKey, type SeizureSummary } from "@/lib/seizure-storage";

export function SeizureNoteCheckboxes({
  labels,
  selected,
  onToggle,
}: {
  labels: SeizureLabels;
  selected: SeizureNoteKey[];
  onToggle: (key: SeizureNoteKey) => void;
}) {
  const options: { key: SeizureNoteKey; label: string }[] = [
    { key: "fall", label: labels.noteFall },
    { key: "breathing", label: labels.noteBreathing },
    { key: "repeated", label: labels.noteRepeated },
  ];

  return (
    <fieldset className="mt-5 space-y-2">
      <legend className="text-sm font-bold text-ink-2">{labels.notesTitle}</legend>
      <div className="space-y-2">
        {options.map((opt) => {
          const checked = selected.includes(opt.key);
          return (
            <label
              key={opt.key}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2 text-sm font-semibold transition-colors ${
                checked ? "border-danger/50 bg-danger-soft text-danger-strong" : "border-rule bg-surface text-ink"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(opt.key)}
                className="size-5 shrink-0 accent-danger"
              />
              <span>{opt.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function SeizureSummaryView({
  titleId,
  titleRef,
  summary,
  minutes,
  labels,
  onToggleNote,
  onClose,
  onClear,
}: {
  titleId: string;
  titleRef: RefObject<HTMLHeadingElement | null>;
  summary: SeizureSummary;
  minutes: number;
  labels: SeizureLabels;
  onToggleNote: (key: SeizureNoteKey) => void;
  onClose: () => void;
  onClear: () => void;
}) {
  return (
    <>
      <p className="text-xs font-extrabold uppercase tracking-wide text-accent-deep">{labels.summaryHeading}</p>
      <h2 id={titleId} ref={titleRef} tabIndex={-1} className="font-display mt-1 text-2xl text-ink sm:text-3xl">
        {fmt(labels.doneTitle, { duration: formatDuration(summary.durationS) })}
      </h2>

      <div className="sticker-card mt-5 space-y-3 p-5">
        <div className="grid grid-cols-2 gap-3 text-base font-bold text-ink">
          <div className="rounded-xl bg-paper p-3">
            <p>{fmt(labels.startedLabel, { time: formatClock(summary.startedAt) })}</p>
          </div>
          <div className="rounded-xl bg-paper p-3">
            <p>{fmt(labels.endedLabel, { time: formatClock(summary.endedAt) })}</p>
          </div>
        </div>
        <p className="text-lg font-extrabold text-ink">
          {fmt(labels.durationLabel, { duration: formatDuration(summary.durationS) })}
        </p>
        {summary.overdue ? (
          <p className="inline-flex rounded-full border border-danger/40 bg-danger-soft px-3 py-1 text-sm font-extrabold text-danger-strong">
            {fmt(labels.overdueBadge, { minutes })}
          </p>
        ) : null}
      </div>

      <SeizureNoteCheckboxes labels={labels} selected={summary.notes} onToggle={onToggleNote} />

      <p className="mt-5 text-base font-semibold text-ink-2">{labels.doneText}</p>

      <div className="mt-auto space-y-2.5 pt-6">
        <button
          type="button"
          onClick={onClose}
          className="sticker-btn sticker-btn-primary min-h-14 w-full text-lg font-bold"
        >
          {labels.close}
        </button>
        <button
          type="button"
          onClick={onClear}
          className="sticker-btn sticker-btn-ghost min-h-12 w-full text-sm font-bold"
        >
          {labels.clearSummary}
        </button>
      </div>
    </>
  );
}
