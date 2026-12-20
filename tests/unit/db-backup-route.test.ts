import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));
import { POST } from "@/app/api/internal/db-backup/route";

const key = "test-key";
const send = (delta = 0, secret = key) => {
  const stamp = String(Math.floor(Date.now() / 1000) + delta);
  return POST(new Request("https://example.test/api/internal/db-backup", {
    method: "POST",
    headers: {
      "X-Meder-Time": stamp,
      "X-Meder-Backup": createHmac("sha256", secret).update("meder:db-backup:v1:" + stamp).digest("hex"),
    },
  }));
};

describe("Encrypted DB backup", () => {
  beforeEach(() => { vi.stubEnv("CRON_SECRET", key); });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); rpc.mockReset(); });
  it("rejects missing, wrong, future and expired signatures before querying", async () => {
    expect((await POST(new Request("https://example.test", { method: "POST" }))).status).toBe(401);
    expect((await send(0, "wrong")).status).toBe(401);
    expect((await send(120)).status).toBe(401);
    expect((await send(-120)).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await send()).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("streams the encrypted bytes without caching", async () => {
    const archive = Buffer.alloc(70000, 0xc1);
    rpc.mockResolvedValueOnce({ data: archive.toString("base64") });
    const r = await send();
    expect(rpc).toHaveBeenCalledWith("encrypted_backup");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(r.headers.get("x-meder-size")).toBe(String(archive.length));
    expect(Buffer.from(await r.arrayBuffer()).equals(archive)).toBe(true);
  });
  it("does not forward database errors or plaintext", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValueOnce({ error: "sensitive" }).mockResolvedValueOnce({ data: "plaintext" });
    for (let i = 0; i < 2; i++) {
      const r = await send();
      expect(r.status).toBe(503);
      expect(await r.json()).toEqual({ error: "unavailable" });
    }
  });
});
