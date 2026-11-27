"use client";

import { useState } from "react";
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

const MESSAGES: Partial<Record<Status, string>> = {
  delivered: "Готово: ваше местоположение отправлено родителю в Telegram. Пожалуйста, оставайтесь рядом и позвоните.",
  not_linked: "Родитель не подключил уведомления в Telegram, поэтому координаты не отправлены. Пожалуйста, позвоните по кнопке выше.",
  failed: "Не получилось отправить. Пожалуйста, позвоните родителю по кнопке выше.",
  denied: "Вы не разрешили доступ к геолокации — ничего не отправлено. Можно просто позвонить по кнопке выше.",
  unavailable: "Телефон не смог определить местоположение. Пожалуйста, позвоните родителю по кнопке выше.",
  already_sent: "Местоположение уже было отправлено с этого открытия карточки.",
};

/**
 * Геопозиция отправляется только по нажатию и только после разрешения
 * в браузере. Без согласия ничего не уходит.
 */
export function LocationButton({ code, scanId }: { code: string; scanId: string | null }) {
  const [status, setStatus] = useState<Status>("idle");

  if (!scanId) return null;

  function send() {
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
  const message = MESSAGES[status];
  const done = status === "delivered" || status === "already_sent";

  return (
    <div>
      {!done ? (
        <button
          type="button"
          onClick={send}
          disabled={busy}
          aria-describedby="location-hint"
          className="flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl bg-brand px-5 text-xl font-bold text-white hover:bg-brand-strong disabled:opacity-70"
        >
          <PinIcon />
          {status === "locating"
            ? "Определяем местоположение…"
            : status === "sending"
              ? "Отправляем…"
              : "Отправить моё местоположение родителю"}
        </button>
      ) : null}
      {status === "idle" ? (
        <p id="location-hint" className="mt-1.5 text-sm text-muted">
          Телефон спросит разрешение. Координаты уйдут родителю один раз; без вашего
          согласия ничего не отправляется.
        </p>
      ) : null}
      {message ? (
        <p
          role={status === "delivered" ? "status" : "alert"}
          className={`mt-2 rounded-xl p-3 font-semibold ${
            status === "delivered" ? "bg-brand-soft text-brand-strong" : "bg-warn-soft text-ink"
          }`}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
