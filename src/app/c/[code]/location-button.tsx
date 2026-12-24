"use client";

import { useEffect, useRef, useState } from "react";
import type { LocationLabels } from "@/lib/i18n/dictionaries";
import { postJson } from "@/lib/post-json";
import { PinIcon } from "./icons";

type Status =
  | "idle"
  | "locating"
  | "sending"
  | "delivered"
  | "queued"
  | "not_linked"
  | "recorded"
  | "failed"
  | "denied"
  | "unavailable"
  | "already_sent"
  | "scan_required";

/**
 * Геопозиция отправляется только по нажатию и только после разрешения
 * в браузере. Без согласия ничего не уходит.
 */
export function LocationButton({
  code,
  scanId,
  token,
  labels,
  demoMessage,
  preview = false,
  unavailable = false,
}: {
  code: string;
  scanId: string | null;
  token?: string | null;
  labels: LocationLabels;
  demoMessage?: string;
  /**
   * Предпросмотр владельца: открытие не записано, отправлять нечего. Кнопку
   * всё равно показываем (неактивной), иначе владелец думает, что она сломана.
   */
  preview?: boolean;
  unavailable?: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const messageRef = useRef<HTMLParagraphElement>(null);
  const done = status === "delivered";
  const recorded = status === "queued" || status === "already_sent" || status === "recorded" || status === "not_linked";
  const finished = done || recorded;

  // Кнопка больше не нужна: фокус переходит на итог, а не в начало страницы.
  useEffect(() => {
    if (finished) messageRef.current?.focus({ preventScroll: true });
  }, [finished]);

  if (preview || unavailable) {
    return (
      <div>
        <button
          type="button"
          disabled
          aria-describedby="location-disabled-hint"
          className="sticker-btn location-action"
        >
          <PinIcon className="size-6 shrink-0" />
          <span className="min-w-0 break-words">{labels.button}</span>
        </button>
        <p id="location-disabled-hint" className="location-hint">
          {preview ? labels.previewHint : labels.unavailableHint}
        </p>
      </div>
    );
  }

  if (!scanId && !demoMessage) return null;

  const busy = status === "locating" || status === "sending";

  function send() {
    if (busy) return;
    if (demoMessage) {
      setStatus("sending");
      window.setTimeout(() => setStatus("delivered"), 250);
      return;
    }
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      return;
    }
    // Токен открытия заменяет cookie meder_scan. Если нет ни того, ни другого,
    // сервер не примет координаты (403 scan_required): не спрашиваем
    // разрешение на геолокацию впустую.
    if (!token && navigator.cookieEnabled === false) {
      setStatus("scan_required");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setStatus("sending");
        try {
          const { ok, data: body } = await postJson<{ delivery: Status; error: string }>(
            `/c/${encodeURIComponent(code)}/location`,
            {
              scanId,
              token: token ?? undefined,
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
            },
          );
          if (ok && body.delivery) setStatus(body.delivery);
          else if (body.error === "already_sent") setStatus("already_sent");
          // Открытие старше часа или код карточки с тех пор изменился.
          else if (body.error === "scan_required") setStatus("scan_required");
          else setStatus("failed");
        } catch {
          setStatus("failed");
        }
      },
      (err) => setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  const message =
    demoMessage && status === "delivered"
      ? demoMessage
      : (labels.messages as Partial<Record<Status, string>>)[status];
  const isNeutralStatus = finished || status === "denied";

  return (
    <div>
      {done ? (
        <button
          type="button"
          disabled
          className="sticker-btn location-action"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5 shrink-0 text-success"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
          <span className="min-w-0 break-words">{labels.sentLabel}</span>
        </button>
      ) : recorded ? null : (
        <button
          type="button"
          onClick={send}
          aria-disabled={busy}
          aria-describedby={status === "idle" ? "location-hint" : undefined}
          className="sticker-btn location-action"
        >
          <PinIcon className="size-6 shrink-0" />
          <span className="min-w-0 break-words">
            {status === "locating" ? labels.locating : status === "sending" ? labels.sending : labels.button}
          </span>
        </button>
      )}
      {status === "idle" ? (
        <p id="location-hint" className="location-hint">
          {labels.hint}
        </p>
      ) : null}
      {/* Ход отправки для экранного диктора: область есть на странице заранее. */}
      <span role="status" className="sr-only">
        {status === "locating" ? labels.locating : status === "sending" ? labels.sending : ""}
      </span>
      {message ? (
        <p
          ref={messageRef}
          tabIndex={-1}
          role={isNeutralStatus ? "status" : "alert"}
          className={`mt-2 rounded-control border p-2 text-sm font-semibold ${
            status === "denied"
              ? "border-rule bg-paper-2 text-ink-2"
              : done || recorded
                ? "border-rule bg-paper-2 text-ink"
                : "border-danger/30 bg-danger-soft text-danger-strong"
          }`}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
