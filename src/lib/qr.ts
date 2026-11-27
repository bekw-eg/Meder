import QRCode from "qrcode";
import { isValidPublicCode } from "@/lib/codes";
import { siteUrl } from "@/lib/env";

/**
 * QR-коды карточек. Уровень коррекции Q (~25%): наклейка останется
 * читаемой, даже если её поцарапали или немного испачкали.
 */
const QR_OPTIONS = { errorCorrectionLevel: "Q" as const, margin: 2 };

export function cardUrl(publicCode: string, base = siteUrl()): string {
  if (!isValidPublicCode(publicCode)) throw new Error("invalid public code");
  return `${base}/c/${publicCode}`;
}

export async function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, { ...QR_OPTIONS, type: "svg", color: { dark: "#000000", light: "#ffffff" } });
}

export async function qrPng(url: string, width = 1024): Promise<Buffer> {
  return QRCode.toBuffer(url, { ...QR_OPTIONS, type: "png", width });
}
