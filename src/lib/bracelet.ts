import type { ScanVia } from "@/lib/nfc";

/**
 * Статус NFC-браслета. У браслета свой код, отдельный от QR-наклейки:
 * потерянный браслет отключается, а наклейка продолжает работать.
 */

export interface CodeRow {
  public_code: string;
  bracelet_code: string;
  bracelet_lost_since: string | null;
  is_active: boolean;
}

/**
 * card — карточка по коду QR; bracelet — карточка по коду браслета;
 * lostBracelet — браслет потерян, вместо карточки заглушка без данных.
 */
export type CodeMatch = "card" | "bracelet" | "lostBracelet";

/**
 * Строка, к которой относится код. Совпадение кодов разных карточек
 * практически невозможно (не меньше 93 случайных бит), но и тогда код QR
 * важнее: наклейка не должна внезапно показать чужую заглушку.
 */
export function pickCodeRow<T extends CodeRow>(rows: readonly T[], code: string): T | null {
  return rows.find((row) => row.public_code === code) ?? rows.find((row) => row.bracelet_code === code) ?? null;
}

export function matchCode(row: CodeRow | null, code: string, via: ScanVia): CodeMatch | null {
  // Отключённая QR-карточка не открывается ни по какому коду.
  if (!row || !row.is_active) return null;
  const lost = row.bracelet_lost_since !== null;
  if (row.public_code === code) {
    // Метки, записанные до отдельного кода браслета, ведут на код QR с
    // пометкой NFC. Для них заглушка — по пометке. Это слабее отдельного кода:
    // пометку можно убрать из ссылки вручную.
    return lost && via === "nfc" ? "lostBracelet" : "card";
  }
  if (row.bracelet_code === code) return lost ? "lostBracelet" : "bracelet";
  return null;
}
