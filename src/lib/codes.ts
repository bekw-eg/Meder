import { randomBytes } from "node:crypto";

/**
 * Алфавит без похожих символов (0/O, 1/l/I), чтобы код можно было
 * продиктовать или переписать с наклейки. 56 символов -> ~5.8 бит на символ;
 * 16 символов дают ~93 бита — перебор невозможен.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

export const PUBLIC_CODE_LENGTH = 16;
export const LINK_CODE_LENGTH = 24;

const PUBLIC_CODE_PATTERN = /^[A-Za-z0-9_-]{12,64}$/;

/** Криптостойкая случайная строка без смещения распределения (rejection sampling). */
export function randomCode(length: number, alphabet = ALPHABET): string {
  if (!Number.isInteger(length) || length < 1) {
    throw new Error("length must be a positive integer");
  }
  const max = Math.floor(256 / alphabet.length) * alphabet.length;
  let out = "";
  while (out.length < length) {
    const bytes = randomBytes(length * 2);
    for (const b of bytes) {
      if (b < max) {
        out += alphabet[b % alphabet.length];
        if (out.length === length) break;
      }
    }
  }
  return out;
}

/** Код карточки для QR-ссылки /c/<code>. */
export function generatePublicCode(): string {
  return randomCode(PUBLIC_CODE_LENGTH);
}

/** Одноразовый код привязки Telegram (/start <code>). */
export function generateLinkCode(): string {
  return randomCode(LINK_CODE_LENGTH);
}

export function isValidPublicCode(code: unknown): code is string {
  return typeof code === "string" && PUBLIC_CODE_PATTERN.test(code);
}
