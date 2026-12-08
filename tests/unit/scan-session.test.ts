import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createLocationScanToken, readLocationScanToken, SCAN_TTL_MS } from "@/lib/scan-session";

const cardCode = "demo-test-card-code";
const scanId = "95d19d5b-9757-4715-9595-bfca243c4040";
const sessionHash = "a".repeat(64);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("signed location scan tokens", () => {
  it("accepts only the original scan and card code", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "local-test-secret");
    const token = createLocationScanToken(cardCode, scanId, sessionHash)!;

    expect(readLocationScanToken(cardCode, scanId, token)).toBe(sessionHash);
    expect(readLocationScanToken("another-card-code", scanId, token)).toBeNull();
    expect(readLocationScanToken(cardCode, "unexpected-scan-id", token)).toBeNull();
    expect(readLocationScanToken(cardCode, scanId, `b${token.slice(1)}`)).toBeNull();
  });

  it("rejects a token once its hour has elapsed", () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "local-test-secret");
    const time = vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    const token = createLocationScanToken(cardCode, scanId, sessionHash)!;
    time.mockReturnValue(1_800_000_000_000 + SCAN_TTL_MS);

    expect(readLocationScanToken(cardCode, scanId, token)).toBeNull();
  });
});
