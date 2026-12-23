"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { fmt } from "@/lib/i18n";
import type { SeizureLabels } from "@/lib/i18n/dictionaries";
import { formatDuration, isOverdue, MAX_SEIZURE_SECONDS, type SeizureEvent } from "@/lib/seizure";
import {
  formatClock,
  parseSavedSummary,
  readRawStorage,
  readSavedStart,
  saveSummary,
  type SeizureNoteKey,
  type SeizureSummary,
} from "@/lib/seizure-storage";
import { ClockIcon, PhoneIcon } from "./icons";
import { SeizureNoteCheckboxes, SeizureSummaryView } from "./seizure-summary-view";
import { TrackedCallLink } from "./tracked-call-link";

type WakeLock = { release: () => Promise<void> };

function noopSubscribe(): () => void {
  return () => {};
}

/**
 * Таймер приступа: полноэкранный секундомер, короткие правила, заметки для врача
 * и кнопка 103. При превышении порога — красный экран и вибрация. После остановки
 * сохраняет сводку для врача скорой на экране карточки.
 */
export function SeizureTimer({
  code,
  scanId,
  token = null,
  minutes,
  labels,
  demo = false,
}: {
  code: string;
  scanId: string | null;
  /** Подписанный токен открытия: заменяет cookie, если браузер её не хранит. */
  token?: string | null;
  minutes: number;
  labels: SeizureLabels;
  demo?: boolean;
}) {
  const storageKey = `meder:seizure:${code}`;
  const summaryKey = `meder:seizure-last:${code}`;
  // Открытие карточки, в котором начался приступ: после перезагрузки страницы
  // scanId может стать новым, а overdue и end сервер примет только в том же.
  // Токен действует только со своим scanId, поэтому хранятся вместе: «scanId токен».
  const scanKey = `meder:seizure-scan:${code}`;

  const [localStart, setStartedAt] = useState<number | null | undefined>(undefined);
  const savedStart = useSyncExternalStore(noopSubscribe, () => readSavedStart(storageKey), () => null);
  const startedAt = localStart === undefined ? savedStart : localStart;

  const [localSummary, setLocalSummary] = useState<SeizureSummary | null | undefined>(undefined);
  const savedSummaryRaw = useSyncExternalStore(noopSubscribe, () => readRawStorage(summaryKey), () => null);
  const savedSummary = useMemo(() => parseSavedSummary(savedSummaryRaw), [savedSummaryRaw]);
  const lastSummary = localSummary === undefined ? savedSummary : localSummary;

  const [viewingSummary, setViewingSummary] = useState(false);
  const [notes, setNotes] = useState<SeizureNoteKey[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const overdueSent = useRef(false);
  const wakeLock = useRef<WakeLock | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const returnFocus = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const report = useCallback(
    (event: SeizureEvent, seconds?: number) => {
      const saved = event === "start" ? null : readRawStorage(scanKey);
      const [target, key] = saved ? saved.split(" ") : [scanId, token];
      if (demo || !target || typeof navigator.sendBeacon !== "function") return;
      try {
        const body = new Blob([JSON.stringify({ scanId: target, token: key, event, seconds })], { type: "application/json" });
        navigator.sendBeacon(`/c/${encodeURIComponent(code)}/seizure`, body);
      } catch {
        // Уведомление не критично: таймер важнее.
      }
    },
    [code, demo, scanId, scanKey, token],
  );

  const running = startedAt !== null && !viewingSummary;
  const elapsedMs = startedAt !== null ? now - startedAt : 0;
  const overdue = running && isOverdue(elapsedMs, minutes);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [running]);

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

  function toggleNote(key: SeizureNoteKey) {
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
      if (scanId) sessionStorage.setItem(scanKey, token ? `${scanId} ${token}` : scanId);
      else sessionStorage.removeItem(scanKey);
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
    report("end", seconds);
    try {
      sessionStorage.removeItem(storageKey);
      sessionStorage.removeItem(scanKey);
    } catch {}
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
    // Нажатая кнопка исчезает вместе со сводкой: фокус — на кнопку таймера.
    if (viewingSummary) returnFocus.current = true;
    else openRef.current?.focus();
    try {
      sessionStorage.removeItem(summaryKey);
    } catch {}
  }

  const modalOpen = running || (viewingSummary && lastSummary !== null);
  // showModal, а не просто слой сверху: страница под таймером недоступна
  // ни клавиатуре, ни экранному диктору.
  const showDialog = useCallback(() => {
    if (dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
    titleRef.current?.focus();
  }, []);
  useEffect(() => {
    if (modalOpen) showDialog();
  }, [modalOpen, viewingSummary, showDialog]);

  useEffect(() => {
    if (!modalOpen && returnFocus.current) {
      returnFocus.current = false;
      openRef.current?.focus();
    }
  }, [modalOpen]);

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
                className="sticker-btn sticker-btn-primary min-h-12 px-3.5 py-1 text-xs"
              >
                {labels.showDoctor}
              </button>
              <button
                type="button"
                onClick={clearSummary}
                className="sticker-btn sticker-btn-ghost min-h-12 px-3 py-1 text-xs"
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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      // Esc и «Назад» закрывают итог, но не идущий таймер: он не должен пропасть случайно.
      onCancel={(event) => {
        if (running) event.preventDefault();
      }}
      // Повторный «Назад» браузер отменить не даёт — открываем снова.
      onClose={() => (running ? showDialog() : closeModal())}
      className={`seizure-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain text-ink ${overdue ? "bg-danger-soft" : "bg-paper"}`}
    >
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 pt-6 pb-[calc(1.5rem+var(--safe-bottom))]">
        {running ? (
          <>
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className="font-display text-xl text-ink sm:text-2xl">
              {overdue ? fmt(labels.overdueTitle, { minutes }) : labels.title}
            </h2>
            <p role="alert" className="sr-only">{overdue ? fmt(labels.overdueTitle, { minutes }) : ""}</p>

            <p
              role="timer"
              aria-live="off"
              className={`font-display mt-4 text-center text-[min(4.5rem,26vw)] leading-none tabular-nums sm:text-8xl ${
                overdue ? "text-danger-strong" : "text-ink"
              }`}
            >
              {formatDuration(elapsedMs / 1000)}
            </p>

            <TrackedCallLink
              href="tel:103"
              code={code}
              scanId={demo ? null : scanId}
              token={token}
              target="103"
              className="sticker-btn sticker-btn-danger mt-5 min-h-16 w-full px-5 py-3 text-xl font-extrabold"
            >
              <PhoneIcon className="size-6 shrink-0" />
              <span>{labels.call103}</span>
            </TrackedCallLink>

            {!overdue ? (
              <p className="mt-4 rounded-2xl border-[1.5px] border-rule bg-surface p-3.5 text-center font-bold text-ink">
                {fmt(labels.thresholdNote, { minutes })}
              </p>
            ) : null}

            <ul className="mt-5 space-y-2.5">
              {labels.steps.map((step) => (
                <li key={step} className="sticker-card p-3.5 text-base font-semibold text-ink">
                  {step}
                </li>
              ))}
            </ul>

            <SeizureNoteCheckboxes labels={labels} selected={notes} onToggle={toggleNote} />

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
          <SeizureSummaryView
            titleId={titleId}
            titleRef={titleRef}
            summary={lastSummary}
            minutes={minutes}
            labels={labels}
            onToggleNote={toggleNote}
            onClose={closeModal}
            onClear={clearSummary}
          />
        ) : null}
      </div>
    </dialog>
  );
}
