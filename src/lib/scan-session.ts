import "server-only";
import { createHash } from "node:crypto";

export const SCAN_SESSION_COOKIE = "meder_scan";
export const SCAN_SESSION_SECONDS = 60 * 60;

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
