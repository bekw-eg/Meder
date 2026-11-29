"use client";

import { useState } from "react";
import type { LocationLabels } from "@/lib/i18n/dictionaries";
import { PinIcon } from "./icons";

type Status =
  | "idle"
  | "locating"
  | "sending"
  | "delivered"
  | "not_linked"
  | "failed"
  | "denied"
  | "unavailable"
  | "already_sent";

/**
 * Геопозиция отправляется только по нажатию и только после разрешения
 * в браузере. Без согласия ничего не уходит.
 */
export function LocationButton({
  code,
  scanId,
  labels,
  demoMessage,
}: {
  code: string;
  scanId: string | null;
  labels: LocationLabels;
  demoMessage?: string;
}) {
  const [status, setStatus] = useState<Status>("idle");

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
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
            }),
          });
          const body = (await res.json().catch(() => ({}))) as { delivery?: Status; error?: string };
          if (res.ok && body.delivery) setStatus(body.delivery);
          else if (body.error === "already_sent") setStatus("already_sent");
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
  const done = status === "delivered" || status === "already_sent";

  return (
    <div>
      {!done ? (
        <button
          type="button"
          onClick={send}
          disabled={busy}
          aria-describedby="location-hint"
          className="sticker-btn sticker-btn-primary min-h-16 w-full px-5 py-3 text-center text-lg font-bold sm:text-xl"
        >
          <PinIcon className="size-6 shrink-0" />
          <span className="min-w-0 break-words">
            {status === "locating" ? labels.locating : status === "sending" ? labels.sending : labels.button}
          </span>
        </button>
      ) : null}
      {status === "idle" ? (
        <p id="location-hint" className="mt-2 px-1 text-sm font-medium text-muted">
          {labels.hint}
        </p>
      ) : null}
      {message ? (
        <p
          role={status === "delivered" ? "status" : "alert"}
          className={`mt-2.5 rounded-2xl border-[1.5px] p-4 font-semibold ${
            status === "delivered"
              ? "border-success/35 bg-success-soft text-ink"
              : "border-amber-300/70 bg-warn-soft text-ink"
          }`}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
