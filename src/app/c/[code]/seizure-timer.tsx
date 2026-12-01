"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { fmt } from "@/lib/i18n";
import type { SeizureLabels } from "@/lib/i18n/dictionaries";
import { formatDuration, isOverdue, MAX_SEIZURE_SECONDS, type SeizureEvent } from "@/lib/seizure";
import { PhoneIcon } from "./icons";
import { TrackedCallLink } from "./tracked-call-link";

type WakeLock = { release: () => Promise<void> };

/**
 * Таймер приступа: полноэкранный секундомер, короткие правила, при превышении
 * порога — красный экран, вибрация и кнопка 103. События уходят на сервер
 * через sendBeacon (уведомления родителям); сам таймер работает и без сети.
 * Начало хранится в sessionStorage — перезагрузка страницы его не сбрасывает.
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
  // undefined — пользователь ещё ничего не нажимал: берём сохранённое начало.
  const [localStart, setStartedAt] = useState<number | null | undefined>(undefined);
  const savedStart = useSyncExternalStore(noopSubscribe, () => readSavedStart(storageKey), () => null);
  const startedAt = localStart === undefined ? savedStart : localStart;
  const [endedS, setEndedS] = useState<number | null>(null);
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

  const running = startedAt !== null && endedS === null;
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

  function start() {
    const t = Date.now();
    setStartedAt(t);
    setNow(t);
    setEndedS(null);
    overdueSent.current = false;
    try {
      sessionStorage.setItem(storageKey, String(t));
    } catch {}
    report("start");
  }

  function stop() {
    const seconds = Math.min(MAX_SEIZURE_SECONDS, Math.round((Date.now() - (startedAt ?? Date.now())) / 1000));
    setEndedS(seconds);
    setStartedAt(startedAt); // закрепить: сохранённое начало сейчас будет удалено
    try {
      sessionStorage.removeItem(storageKey);
    } catch {}
    report("end", seconds);
  }

  function close() {
    returnFocus.current = true;
    setStartedAt(null);
    setEndedS(null);
  }

  // Фокус на заголовок при открытии таймера и при показе итога.
  const opened = startedAt !== null;
  const ended = endedS !== null;
  useEffect(() => {
    if (opened) titleRef.current?.focus();
  }, [opened, ended]);

  // После «Закрыть» фокус возвращается на кнопку таймера.
  useEffect(() => {
    if (startedAt === null && returnFocus.current) {
      returnFocus.current = false;
      openRef.current?.focus();
    }
  }, [startedAt]);

  if (startedAt === null) {
    return (
      <button
        ref={openRef}
        type="button"
        onClick={start}
        className="sticker-btn sticker-btn-secondary min-h-16 w-full px-5 py-3 text-lg font-extrabold sm:text-xl"
      >
        <span aria-hidden="true">⏱</span>
        <span>{labels.open}</span>
      </button>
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
        {endedS === null ? (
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
        ) : (
          <>
            <h2 id={titleId} ref={titleRef} tabIndex={-1} className="font-display text-2xl text-ink">
              {fmt(labels.doneTitle, { duration: formatDuration(endedS) })}
            </h2>
            <p className="mt-3 text-lg font-semibold text-ink-2">{labels.doneText}</p>
            <button
              type="button"
              onClick={close}
              className="sticker-btn sticker-btn-secondary mt-6 min-h-14 w-full text-lg font-bold"
            >
              {labels.close}
            </button>
          </>
        )}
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
