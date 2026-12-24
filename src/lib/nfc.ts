/**
 * NFC-метки: ссылка с кодом браслета (отдельным от QR, см. src/lib/bracelet.ts)
 * и пометкой источника для журнала. Старые метки несут код QR с той же пометкой.
 */

import { isValidPublicCode } from "./codes";

export type ScanVia = "qr" | "nfc";

export function nfcUrl(cardUrl: string): string {
  return `${cardUrl}?src=nfc`;
}

/** `?src=nfc` → nfc, всё остальное — qr. */
export function parseScanVia(src: string | string[] | undefined): ScanVia {
  const value = Array.isArray(src) ? src[0] : src;
  return value === "nfc" ? "nfc" : "qr";
}

/** /c/<код>/unavailable — намеренно несуществующая страница, см. proxy.ts. */
export const UNAVAILABLE = "unavailable";
export const CARD_PATH_HEADER = "x-meder-card-path";

/** Путь карточки с той же пометкой источника: от неё зависит, какой носитель открыт. */
export function cardPath(code: string, src: string | string[] | undefined, suffix?: typeof UNAVAILABLE): string {
  const query = src === "nfc" || src === "qr" ? `?src=${src}` : "";
  // Повреждённая ссылка ведёт на тот же экран, но её текст в адрес не попадает.
  return `/c/${isValidPublicCode(code) ? code : "invalid"}${suffix ? `/${suffix}` : ""}${query}`;
}
