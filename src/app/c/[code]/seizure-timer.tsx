"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { fmt } from "@/lib/i18n";
import type { SeizureLabels } from "@/lib/i18n/dictionaries";
import { formatDuration, isOverdue, MAX_SEIZURE_SECONDS, type SeizureEvent } from "@/lib/seizure";
import { ClockIcon, PhoneIcon } from "./icons";
import { TrackedCallLink } from "./tracked-call-link";

type WakeLock = { release: () => Promise<void> };
type NoteKey = "fall" | "breathing" | "repeated";

interface SeizureSummary {
  startedAt: number;
  endedAt: number;
  durationS: number;
  overdue: boolean;
  notes: NoteKey[];
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Таймер приступа: полноэкранный секундомер, короткие правила, заметки для врача,
 * при превышении порога — красный экран, вибрация и кнопка 103. После остановки
 * сохраняет сводку для врача скорой на экране карточки.
 */
export function SeizureTimer({
  code,
  scanId,
  minutes,
  labels,
  demo = false,
}: {
  code: string;
  scanId: string | null;
  minutes: number;
  labels: SeizureLabels;
  demo?: boolean;
}) {
  const storageKey = `meder:seizure:${code}`;
  const summaryKey = `meder:seizure-last:${code}`;

  // undefined — пользователь ещё ничего не нажимал: берём сохранённое начало.
  const [localStart, setStartedAt] = useState<number | null | undefined>(undefined);
  const savedStart = useSyncExternalStore(noopSubscribe, () => readSavedStart(storageKey), () => null);
  const startedAt = localStart === undefined ? savedStart : localStart;

  const [localSummary, setLocalSummary] = useState<SeizureSummary | null | undefined>(undefined);
  const savedSummaryRaw = useSyncExternalStore(noopSubscribe, () => readRawStorage(summaryKey), () => null);
  const savedSummary = useMemo(() => parseSavedSummary(savedSummaryRaw), [savedSummaryRaw]);
  const lastSummary = localSummary === undefined ? savedSummary : localSummary;

  const [viewingSummary, setViewingSummary] = useState(false);
  const [notes, setNotes] = useState<NoteKey[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const overdueSent = useRef(false);
  const wakeLock = useRef<WakeLock | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const returnFocus = useRef(false);

  const report = useCallback(
    (event: SeizureEvent, seconds?: number) => {
      if (demo || !scanId || typeof navigator.sendBeacon !== "function") return;
      try {
        const body = new Blob([JSON.stringify({ scanId, event, seconds })], { type: "application/json" });
        navigator.sendBeacon(`/c/${encodeURIComponent(code)}/seizure`, body);
      } catch {
        // Уведомление не критично: таймер важнее.
      }
    },
    [code, demo, scanId],
  );

  const running = startedAt !== null && !viewingSummary;
  const elapsedMs = startedAt !== null ? now - startedAt : 0;
  const overdue = running && isOverdue(elapsedMs, minutes);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [running]);

  // Экран не должен гаснуть, пока идёт таймер.
  useEffect(() => {
    if (!running) return;
    const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLock> } };
    async function acquire() {
      try {
        if (nav.wakeLock && document.visibilityState === "visible") {
          wakeLock.current = await nav.wakeLock.request("screen");
        }
      } catch {
        // Нет поддержки или батарея в режиме экономии — таймер работает и так.
      }
    }
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      document.removeEventListener("visibilitychange", acquire);
      void wakeLock.current?.release().catch(() => {});
      wakeLock.current = null;
    };
  }, [running]);

  useEffect(() => {
    if (!overdue || overdueSent.current) return;
    overdueSent.current = true;
    try {
      navigator.vibrate?.([400, 200, 400, 200, 400]);
    } catch {
      // Вибрация необязательна.
    }
    report("overdue");
  }, [overdue, report]);

  function toggleNote(key: NoteKey) {
    setNotes((prev) => {
      const next = prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key];
      if (viewingSummary && lastSummary) {
        const updated: SeizureSummary = { ...lastSummary, notes: next };
        setLocalSummary(updated);
        saveSummary(summaryKey, updated);
      }
      return next;
    });
  }

  function start() {
    const t = Date.now();
    setStartedAt(t);
    setNow(t);
    setViewingSummary(false);
    setNotes([]);
    overdueSent.current = false;
    try {
      sessionStorage.setItem(storageKey, String(t));
    } catch {}
    report("start");
  }

  function stop() {
    const endTs = Date.now();
    const startTs = startedAt ?? endTs;
    const seconds = Math.min(MAX_SEIZURE_SECONDS, Math.max(0, Math.round((endTs - startTs) / 1000)));
    const summary: SeizureSummary = {
      startedAt: startTs,
      endedAt: endTs,
      durationS: seconds,
      overdue: isOverdue(endTs - startTs, minutes),
      notes,
    };
    setLocalSummary(summary);
    saveSummary(summaryKey, summary);
    setViewingSummary(true);
    setStartedAt(null);
    try {
      sessionStorage.removeItem(storageKey);
    } catch {}
    report("end", seconds);
  }

  function closeModal() {
    returnFocus.current = true;
    setViewingSummary(false);
    setStartedAt(null);
  }

  function reopenSummary() {
    if (!lastSummary) return;
    setNotes(lastSummary.notes);
    setViewingSummary(true);
  }

  function clearSummary() {
    setLocalSummary(null);
    setViewingSummary(false);
    setNotes([]);
    try {
      sessionStorage.removeItem(summaryKey);
    } catch {}
  }

  const modalOpen = running || (viewingSummary && lastSummary !== null);
  useEffect(() => {
    if (modalOpen) titleRef.current?.focus();
  }, [modalOpen, viewingSummary]);

  useEffect(() => {
    if (!modalOpen && returnFocus.current) {
      returnFocus.current = false;
      openRef.current?.focus();
    }
  }, [modalOpen]);

  const noteOptions: { key: NoteKey; label: string }[] = [
    { key: "fall", label: labels.noteFall },
    { key: "breathing", label: labels.noteBreathing },
    { key: "repeated", label: labels.noteRepeated },
  ];

  if (!modalOpen) {
    return (
      <div className="space-y-2.5">
        {lastSummary ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border-[1.5px] border-accent/35 bg-brand-soft px-4 py-3"
          >
            <p className="text-sm font-bold text-ink">
              {fmt(labels.lastBanner, {
                time: formatClock(lastSummary.startedAt),
                duration: formatDuration(lastSummary.durationS),
              })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={reopenSummary}
                className="sticker-btn sticker-btn-primary min-h-9 px-3.5 py-1 text-xs"
              >
                {labels.showDoctor}
              </button>
              <button
                type="button"
                onClick={clearSummary}
                className="sticker-btn sticker-btn-ghost min-h-9 px-3 py-1 text-xs"
              >
                {labels.clearSummary}
              </button>
            </div>
          </div>
        ) : null}

        <button
          ref={openRef}
          type="button"
          onClick={start}
          className="sticker-btn sticker-btn-secondary min-h-16 w-full px-5 py-3 text-lg font-extrabold sm:text-xl"
        >
          <ClockIcon className="size-6 shrink-0" />
          <span>{labels.open}</span>
        </button>
      </div>
    );
  }

  const tone = overdue ? "bg-danger-soft" : "bg-paper";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className={`fixed inset-0 z-50 overflow-y-auto ${tone}`}
    >
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 py-6">
        {running ? (
          <>
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className="font-display text-xl text-ink sm:text-2xl">
              {overdue ? fmt(labels.overdueTitle, { minutes }) : labels.title}
            </h2>

            <p
              role="timer"
              aria-live="off"
              className={`font-display mt-4 text-center text-7xl tabular-nums sm:text-8xl ${
                overdue ? "text-danger-strong" : "text-ink"
              }`}
            >
              {formatDuration(elapsedMs / 1000)}
            </p>

            {overdue ? (
              <TrackedCallLink
                href="tel:103"
                code={code}
                scanId={demo ? null : scanId}
                target="103"
                className="sticker-btn sticker-btn-danger mt-5 min-h-16 w-full px-5 py-3 text-xl font-extrabold"
              >
                <PhoneIcon className="size-6 shrink-0" />
                <span>{labels.call103}</span>
              </TrackedCallLink>
            ) : (
              <p className="mt-4 rounded-2xl border-[1.5px] border-rule bg-surface p-3.5 text-center font-bold text-ink">
                {fmt(labels.thresholdNote, { minutes })}
              </p>
            )}

            <ul className="mt-5 space-y-2.5">
              {labels.steps.map((step) => (
                <li key={step} className="sticker-card p-3.5 text-base font-semibold text-ink">
                  {step}
                </li>
              ))}
            </ul>

            {/* Быстрые отметки для врача скорой */}
            <fieldset className="mt-5 space-y-2">
              <legend className="text-sm font-bold text-ink-2">{labels.notesTitle}</legend>
              <div className="space-y-2">
                {noteOptions.map((opt) => {
                  const checked = notes.includes(opt.key);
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
                        onChange={() => toggleNote(opt.key)}
                        className="size-5 shrink-0 accent-danger"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-auto space-y-3 pt-6">
              {demo && !overdue ? (
                <button
                  type="button"
                  onClick={() => setStartedAt((startedAt ?? Date.now()) - minutes * 60_000)}
                  className="sticker-btn sticker-btn-ghost min-h-12 w-full text-sm font-bold"
                >
                  {fmt(labels.demoSkip, { minutes })}
                </button>
              ) : null}
              <button
                type="button"
                onClick={stop}
                className="sticker-btn sticker-btn-ink min-h-16 w-full text-lg font-extrabold"
              >
                {labels.stop}
              </button>
              {demo ? <p className="text-center text-sm font-medium text-muted">{labels.demoNote}</p> : null}
            </div>
          </>
        ) : lastSummary ? (
          <>
            <p className="text-xs font-extrabold uppercase tracking-wide text-accent-deep">{labels.summaryHeading}</p>
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className="font-display mt-1 text-2xl text-ink sm:text-3xl">
              {fmt(labels.doneTitle, { duration: formatDuration(lastSummary.durationS) })}
            </h2>

            <div className="sticker-card mt-5 space-y-3 p-5">
              <div className="grid grid-cols-2 gap-3 text-base font-bold text-ink">
                <div className="rounded-xl bg-paper p-3">
                  <p>{fmt(labels.startedLabel, { time: formatClock(lastSummary.startedAt) })}</p>
                </div>
                <div className="rounded-xl bg-paper p-3">
                  <p>{fmt(labels.endedLabel, { time: formatClock(lastSummary.endedAt) })}</p>
                </div>
              </div>
              <p className="text-lg font-extrabold text-ink">
                {fmt(labels.durationLabel, { duration: formatDuration(lastSummary.durationS) })}
              </p>
              {lastSummary.overdue ? (
                <p className="inline-flex rounded-full border border-danger/40 bg-danger-soft px-3 py-1 text-sm font-extrabold text-danger-strong">
                  {fmt(labels.overdueBadge, { minutes })}
                </p>
              ) : null}
            </div>

            <fieldset className="mt-5 space-y-2">
              <legend className="text-sm font-bold text-ink-2">{labels.notesTitle}</legend>
              <div className="space-y-2">
                {noteOptions.map((opt) => {
                  const checked = lastSummary.notes.includes(opt.key);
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
                        onChange={() => toggleNote(opt.key)}
                        className="size-5 shrink-0 accent-danger"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <p className="mt-5 text-base font-semibold text-ink-2">{labels.doneText}</p>

            <div className="mt-auto space-y-2.5 pt-6">
              <button
                type="button"
                onClick={closeModal}
                className="sticker-btn sticker-btn-primary min-h-14 w-full text-lg font-bold"
              >
                {labels.close}
              </button>
              <button
                type="button"
                onClick={clearSummary}
                className="sticker-btn sticker-btn-ghost min-h-12 w-full text-sm font-bold"
              >
                {labels.clearSummary}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function noopSubscribe(): () => void {
  return () => {};
}

/** Начало идущего приступа из sessionStorage (переживает перезагрузку страницы). */
function readSavedStart(key: string): number | null {
  try {
    const saved = Number(sessionStorage.getItem(key));
    return saved && Date.now() - saved < MAX_SEIZURE_SECONDS * 1000 ? saved : null;
  } catch {
    return null;
  }
}

function saveSummary(key: string, summary: SeizureSummary) {
  try {
    sessionStorage.setItem(key, JSON.stringify(summary));
  } catch {}
}

function readRawStorage(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function parseSavedSummary(raw: string | null): SeizureSummary | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SeizureSummary>;
    if (typeof parsed.startedAt !== "number" || typeof parsed.endedAt !== "number" || typeof parsed.durationS !== "number") {
      return null;
    }
    if (Date.now() - parsed.endedAt > MAX_SEIZURE_SECONDS * 1000) return null;
    const notes = Array.isArray(parsed.notes)
      ? parsed.notes.filter((n): n is NoteKey => n === "fall" || n === "breathing" || n === "repeated")
      : [];
    return {
      startedAt: parsed.startedAt,
      endedAt: parsed.endedAt,
      durationS: parsed.durationS,
      overdue: Boolean(parsed.overdue),
      notes,
    };
  } catch {
    return null;
  }
}
