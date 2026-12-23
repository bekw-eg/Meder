import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SCAN_SESSION_COOKIE = "meder_scan";
export const SCAN_SESSION_SECONDS = 60 * 60;
export const SCAN_TTL_MS = SCAN_SESSION_SECONDS * 1000;

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function readScanSession(headers: Headers): string | null {
  for (const cookie of headers.get("cookie")?.split(";") ?? []) {
    const [name, value] = cookie.trim().split("=", 2);
    if (name === SCAN_SESSION_COOKIE && SESSION_ID.test(value ?? "")) return value;
  }
  return null;
}

export function scanSessionHash(headers: Headers): string | null {
  const session = readScanSession(headers);
  return session ? createHash("sha256").update(session).digest("hex") : null;
}

function locationSignature(value: string, key: string) {
  return createHmac("sha256", key).update("meder:location-scan:v1:").update(value).digest();
}

/**
 * Сессия открытия для отметок со страницы карточки: подписанный токен страницы
 * заменяет cookie, если браузер её не сохранил. Токен действует только для
 * своего кода и scanId.
 */
export function requestScanSession(headers: Headers, code: string, scanId: string, token?: string | null): string | null {
  return token ? readLocationScanToken(code, scanId, token) : scanSessionHash(headers);
}

export function createLocationScanToken(code: string, scanId: string, sessionHash: string): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  const expires = Date.now() + SCAN_TTL_MS;
  const signature = locationSignature(`${code}:${scanId}:${sessionHash}:${expires}`, key);
  return `${sessionHash}.${expires}.${signature.toString("base64url")}`;
}

export function readLocationScanToken(code: string, scanId: string, token: string): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const match = /^([a-f0-9]{64})\.(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!key || !match) return null;
  const [, sessionHash, expires, signature] = match;
  if (Number(expires) <= Date.now()) return null;
  const expected = locationSignature(`${code}:${scanId}:${sessionHash}:${expires}`, key);
  return timingSafeEqual(Buffer.from(signature, "base64url"), expected) ? sessionHash : null;
}
