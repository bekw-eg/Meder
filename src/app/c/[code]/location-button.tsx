"use client";

import { useState } from "react";
import type { LocationLabels } from "@/lib/i18n/dictionaries";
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

  if (preview || unavailable) {
    return (
      <div>
        <button
          type="button"
          disabled
          aria-describedby="location-disabled-hint"
          className="sticker-btn sticker-btn-ink min-h-16 w-full cursor-not-allowed px-5 py-3 text-center text-lg font-bold opacity-60 sm:text-xl"
        >
          <PinIcon className="size-6 shrink-0" />
          <span className="min-w-0 break-words">{labels.button}</span>
        </button>
        <p id="location-disabled-hint" className="mt-2 px-1 text-sm font-medium text-muted">
          {preview ? labels.previewHint : labels.unavailableHint}
        </p>
      </div>
    );
  }

  if (!scanId && !demoMessage) return null;

  function send() {
    if (demoMessage) {
      setStatus("sending");
      window.setTimeout(() => setStatus("delivered"), 250);
      return;
    }
    if (!("geolocation" in navigator)) {
      setStatus("unavailable");
      return;
    }
    // Без cookie meder_scan сервер не примет координаты (403 scan_required):
    // не спрашиваем разрешение на геолокацию впустую.
    if (navigator.cookieEnabled === false) {
      setStatus("scan_required");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setStatus("sending");
        try {
          const res = await fetch(`/c/${encodeURIComponent(code)}/location`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              scanId,
              token: token ?? undefined,
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
            }),
          });
          const body = (await res.json().catch(() => ({}))) as { delivery?: Status; error?: string };
          if (res.ok && body.delivery) setStatus(body.delivery);
          else if (body.error === "already_sent") setStatus("already_sent");
          // Браузер не сохранил cookie открытия (встроенный браузер мессенджера,
          // приватный режим) или открытие старше часа.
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

  const busy = status === "locating" || status === "sending";
  const message =
    demoMessage && status === "delivered"
      ? demoMessage
      : (labels.messages as Partial<Record<Status, string>>)[status];
  const done = status === "delivered";
  const recorded = status === "queued" || status === "already_sent" || status === "recorded" || status === "not_linked";
  const isNeutralStatus = done || recorded || status === "denied";

  return (
    <div>
      {done ? (
        <button
          type="button"
          disabled
          className="flex min-h-16 w-full cursor-default items-center justify-center gap-2 rounded-full border-[1.5px] border-success/35 bg-success-soft px-5 py-3 text-center text-base font-bold text-ink sm:text-lg"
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
          disabled={busy}
          aria-describedby={status === "idle" ? "location-hint" : undefined}
          className="sticker-btn sticker-btn-ink min-h-16 w-full px-5 py-3 text-center text-lg font-bold sm:text-xl"
        >
          <PinIcon className="size-6 shrink-0" />
          <span className="min-w-0 break-words">
            {status === "locating" ? labels.locating : status === "sending" ? labels.sending : labels.button}
          </span>
        </button>
      )}
      {status === "idle" ? (
        <p id="location-hint" className="mt-2 px-1 text-sm font-medium text-muted">
          {labels.hint}
        </p>
      ) : null}
      {message ? (
        <p
          role={isNeutralStatus ? "status" : "alert"}
          className={`mt-2.5 rounded-2xl border p-4 font-semibold ${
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
