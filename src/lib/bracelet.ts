import type { ScanVia } from "@/lib/nfc";

/**
 * Статус NFC-браслета. У браслета свой код, отдельный от QR-наклейки:
 * потерянный браслет отключается, а наклейка продолжает работать.
 *
 * Отметка «потерян» блокирует браслет не сразу, а через BRACELET_GRACE_MINUTES.
 * Если владелец ошибся и браслет на человеке, тот, кто рядом, в эти минуты ещё
 * видит карточку, а владелец получает уведомление о каждом касании и успевает
 * нажать «Браслет нашёлся». Блокировка вычисляется при каждом открытии —
 * отдельного планировщика не нужно.
 */
export const BRACELET_GRACE_MINUTES = 30;

export interface CodeRow {
  public_code: string;
  bracelet_code: string;
  bracelet_lost_since: string | null;
  is_active: boolean;
}

/**
 * card — карточка по коду QR; bracelet — карточка по коду браслета;
 * braceletLostPending — браслет отмечен потерянным, но 30 минут ещё не прошли:
 * карточка видна, владельцу уходит уведомление;
 * lostBracelet — браслет заблокирован, вместо карточки заглушка без данных.
 */
export type CodeMatch = "card" | "bracelet" | "braceletLostPending" | "lostBracelet";

export type BraceletState = "ok" | "pending" | "blocked";

/** Касания браслета посторонними (журнал открытий, via = nfc). */
export interface BraceletTouches {
  /** Последнее касание за всё время. */
  last: string | null;
  /** Касаний с момента отметки «потерян»; null — браслет не потерян. */
  sinceLost: number | null;
}

/** Когда отмеченный потерянным браслет перестанет открывать карточку. */
export function braceletBlockAt(lostSince: string): Date {
  return new Date(new Date(lostSince).getTime() + BRACELET_GRACE_MINUTES * 60 * 1000);
}

/** Сколько миллисекунд осталось до блокировки; 0 — уже заблокирован или не потерян. */
export function braceletRemainingMs(lostSince: string | null, now: Date = new Date()): number {
  if (lostSince === null) return 0;
  return Math.max(0, braceletBlockAt(lostSince).getTime() - now.getTime());
}

/** Минуты до блокировки для сообщений: округляем вверх, минимум 1. */
export function minutesUntil(until: Date, at: Date): number {
  return Math.max(1, Math.ceil((until.getTime() - at.getTime()) / 60_000));
}

export function braceletState(lostSince: string | null, now: Date = new Date()): BraceletState {
  if (lostSince === null) return "ok";
  return now.getTime() >= braceletBlockAt(lostSince).getTime() ? "blocked" : "pending";
}

/**
 * Строка, к которой относится код. Совпадение кодов разных карточек
 * исключает триггер cards_codes_disjoint в базе; если оно всё же случится,
 * код QR важнее: наклейка не должна внезапно показать чужую заглушку.
 */
export function pickCodeRow<T extends CodeRow>(rows: readonly T[], code: string): T | null {
  return rows.find((row) => row.public_code === code) ?? rows.find((row) => row.bracelet_code === code) ?? null;
}

export function matchCode(row: CodeRow | null, code: string, via: ScanVia, now: Date = new Date()): CodeMatch | null {
  // Отключённая QR-карточка не открывается ни по какому коду.
  if (!row || !row.is_active) return null;
  const state = braceletState(row.bracelet_lost_since, now);
  const lostMatch: CodeMatch = state === "blocked" ? "lostBracelet" : "braceletLostPending";
  if (row.public_code === code) {
    // Метки, записанные до отдельного кода браслета, ведут на код QR с
    // пометкой NFC. Для них заглушка — по пометке. Это слабее отдельного кода:
    // пометку можно убрать из ссылки вручную.
    return state !== "ok" && via === "nfc" ? lostMatch : "card";
  }
  if (row.bracelet_code === code) return state === "ok" ? "bracelet" : lostMatch;
  return null;
}
