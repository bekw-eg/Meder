/** NFC-метки: та же ссылка, что в QR, с пометкой источника для журнала. */

export type ScanVia = "qr" | "nfc";

export function nfcUrl(cardUrl: string): string {
  return `${cardUrl}?src=nfc`;
}

/** `?src=nfc` → nfc, всё остальное — qr. */
export function parseScanVia(src: string | string[] | undefined): ScanVia {
  const value = Array.isArray(src) ? src[0] : src;
  return value === "nfc" ? "nfc" : "qr";
}
