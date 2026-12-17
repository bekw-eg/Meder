"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BRACELET_GRACE_MINUTES } from "@/lib/bracelet";
import { useOwnerTranslator } from "@/lib/i18n/owner-locale";

const TOTAL_MS = BRACELET_GRACE_MINUTES * 60 * 1000;

function clock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * Живой отсчёт до блокировки потерянного браслета.
 *
 * Остаток считает сервер (remainingMs): часы на телефоне владельца могут
 * врать. Дальше отсчёт идёт по монотонному таймеру браузера. На нуле страница
 * обновляется, и сервер показывает заблокированный браслет.
 */
export function BraceletCountdown({
  remainingMs,
  compact = false,
}: {
  remainingMs: number;
  /** Короткий вид для списка карточек: только «мм:сс». */
  compact?: boolean;
}) {
  const t = useOwnerTranslator();
  const router = useRouter();
  const [left, setLeft] = useState(remainingMs);
  const [synced, setSynced] = useState(remainingMs);

  // После router.refresh() сервер присылает новый остаток: берём его.
  if (synced !== remainingMs) {
    setSynced(remainingMs);
    setLeft(remainingMs);
  }

  useEffect(() => {
    const deadline = performance.now() + remainingMs;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const tick = setInterval(() => {
      const next = Math.max(0, deadline - performance.now());
      setLeft(next);
      if (next === 0) {
        clearInterval(tick);
        // Небольшой запас, чтобы сервер точно увидел, что 30 минут прошли.
        refreshTimer = setTimeout(() => router.refresh(), 1500);
      }
    }, 1000);
    return () => {
      clearInterval(tick);
      if (refreshTimer) clearTimeout(refreshTimer);
    };
  }, [remainingMs, router]);

  const text = clock(left);
  const label = t("До блокировки браслета осталось {0}", text);

  if (compact) {
    return (
      <span className="tabular-nums" aria-label={label} title={label}>
        {text}
      </span>
    );
  }

  const share = Math.min(1, left / TOTAL_MS);
  return (
    <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-danger-strong">{t("До блокировки браслета")}</p>
      <p className="mt-1 font-display text-4xl leading-none text-danger-strong tabular-nums" aria-label={label}>
        {left > 0 ? text : t("Блокируем…")}
      </p>
      <div
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white"
        role="progressbar"
        aria-label={t("Осталось времени до блокировки")}
        aria-valuemin={0}
        aria-valuemax={BRACELET_GRACE_MINUTES * 60}
        aria-valuenow={Math.ceil(left / 1000)}
        aria-valuetext={label}
      >
        <div className="h-full rounded-full bg-danger transition-[width] duration-1000 ease-linear" style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}
