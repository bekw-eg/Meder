/**
 * NFC-метки: ссылка с кодом браслета (отдельным от QR, см. src/lib/bracelet.ts)
 * и пометкой источника для журнала. Старые метки несут код QR с той же пометкой.
 */

export type ScanVia = "qr" | "nfc";

export function nfcUrl(cardUrl: string): string {
  return `${cardUrl}?src=nfc`;
}

/** `?src=nfc` → nfc, всё остальное — qr. */
export function parseScanVia(src: string | string[] | undefined): ScanVia {
  const value = Array.isArray(src) ? src[0] : src;
  return value === "nfc" ? "nfc" : "qr";
}
