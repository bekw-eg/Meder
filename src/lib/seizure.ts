/** Таймер приступа: общие правила для формы, карточки, сервера и сообщений. */

/**
 * Порог «вызывать 103». Не больше 5 минут: приступ дольше 5 минут считается
 * неотложным состоянием, и вызывать скорую нужно уже тогда. Меньше — можно,
 * если так сказал лечащий врач.
 */
export const SEIZURE_MINUTES_OPTIONS = [2, 3, 4, 5] as const;
export const DEFAULT_SEIZURE_MINUTES = 5;
/** Длительность длиннее двух часов — ошибка часов на телефоне, не записываем. */
export const MAX_SEIZURE_SECONDS = 7200;

export type SeizureEvent = "start" | "overdue" | "end";

/** Значение поля формы: "" — таймер выключен, иначе порог из списка. */
export function parseSeizureMinutes(raw: unknown): number | null | undefined {
  if (raw === "" || raw === null || raw === undefined) return null;
  const n = Number(raw);
  return (SEIZURE_MINUTES_OPTIONS as readonly number[]).includes(n) ? n : undefined;
}

/** 75 → "1:15". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(s / 60);
  const seconds = String(s % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function isOverdue(elapsedMs: number, minutes: number): boolean {
  return elapsedMs >= minutes * 60_000;
}
