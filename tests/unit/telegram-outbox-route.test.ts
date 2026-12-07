import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { deliver } = vi.hoisted(() => ({ deliver: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/telegram/outbox", () => ({ deliverQueuedTelegram: deliver }));

import { GET } from "@/app/api/internal/telegram-outbox/route";

const URL = "http://localhost/api/internal/telegram-outbox";
const SECRET = "test-cron-secret-value";

function call(authorization?: string) {
  return GET(new Request(URL, { headers: authorization === undefined ? {} : { Authorization: authorization } }));
}

describe("GET /api/internal/telegram-outbox", () => {
  beforeEach(() => {
    deliver.mockResolvedValue({ attempted: 2, delivered: 1 });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("без CRON_SECRET в окружении отвечает 401 даже на пустой заголовок", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
    expect((await call()).status).toBe(401);
    expect(deliver).not.toHaveBeenCalled();
  });

  it("без заголовка Authorization отвечает 401", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
    expect(deliver).not.toHaveBeenCalled();
  });

  it("с неверным секретом отвечает 401", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    for (const header of [`Bearer ${SECRET}x`, `Bearer ${SECRET.slice(0, -1)}`, SECRET, `bearer ${SECRET}`]) {
      expect((await call(header)).status, header).toBe(401);
    }
    expect(deliver).not.toHaveBeenCalled();
  });

  it("с верным секретом разбирает всю очередь и возвращает счётчики", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(await res.json()).toEqual({ attempted: 2, delivered: 1 });
    expect(deliver).toHaveBeenCalledTimes(1);
    expect(deliver).toHaveBeenCalledWith();
  });

  it("при сбое очереди отвечает 503, чтобы планировщик показал ошибку", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    deliver.mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await call(`Bearer ${SECRET}`)).status).toBe(503);
  });
});
