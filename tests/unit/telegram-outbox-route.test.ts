import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { deliver, deliverTeam, teamHealth, health, send, hit, refund } = vi.hoisted(() => ({
  deliver: vi.fn(),
  deliverTeam: vi.fn(),
  teamHealth: vi.fn(),
  health: vi.fn(),
  send: vi.fn(),
  hit: vi.fn(),
  refund: vi.fn(),
}));

vi.mock("server-only", () => ({}));
const reminders = vi.hoisted(() => vi.fn());
vi.mock("@/lib/family-reminders", () => ({ queueFamilyReminders: reminders }));
vi.mock("@/lib/telegram/outbox", async () => {
  const actual = await vi.importActual<typeof import("@/lib/telegram/outbox")>("@/lib/telegram/outbox");
  return { deliverQueuedTelegram: deliver, outboxHealth: health, isOutboxHealthy: actual.isOutboxHealthy };
});
vi.mock("@/lib/telegram/team-outbox", () => ({ deliverTeamOutbox: deliverTeam, teamOutboxHealth: teamHealth }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));
vi.mock("@/lib/telegram/api", () => ({ sendMessage: send }));
vi.mock("@/lib/rate-limit", () => ({ hitLimit: hit, refundLimit: refund }));

const HEALTHY = { pending: 0, oldestPendingS: 0, failuresLastHour: 0 };

import { GET } from "@/app/api/internal/telegram-outbox/route";

const URL = "http://localhost/api/internal/telegram-outbox";
const SECRET = "test-cron-secret-value";

const sweep = vi.hoisted(() => vi.fn());
vi.mock("@/lib/card-photo", () => ({ sweepOrphanPhotos: sweep }));

function call(authorization?: string) {
  return GET(new Request(URL, { headers: authorization === undefined ? {} : { Authorization: authorization } }));
}

describe("GET /api/internal/telegram-outbox", () => {
  beforeEach(() => {
    reminders.mockResolvedValue(undefined);
    deliver.mockResolvedValue({ attempted: 2, delivered: 1 });
    deliverTeam.mockResolvedValue({ attempted: 1, delivered: 1 });
    teamHealth.mockResolvedValue(HEALTHY);
    health.mockResolvedValue(HEALTHY);
    hit.mockResolvedValue("allowed");
    send.mockResolvedValue(true);
    sweep.mockResolvedValue(0);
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

  it("сбой уборки фото не делает очередь нездоровой, а уборка идёт после тревог", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.spyOn(console, "error").mockImplementation(() => {});
    sweep.mockRejectedValueOnce(new Error("down"));
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ healthy: true, photosRemoved: null });
    expect(sweep.mock.invocationCallOrder[0]).toBeGreaterThan(deliver.mock.invocationCallOrder[0]);
  });

  it("без заголовка Authorization отвечает 401", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    const res = await call();
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
    expect(deliver).not.toHaveBeenCalled();
    expect(reminders).not.toHaveBeenCalled();
  });

  it("принимает одноразовый запуск из базы и отклоняет повтор", async () => {
    const ticket = "b".repeat(64);
    const tick = () => GET(new Request(URL, { headers: { "x-meder-tick": ticket } }));
    rpc.mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({ data: false });
    expect((await tick()).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("claim_telegram_tick", { p_ticket: ticket });
    expect((await tick()).status).toBe(401);
    expect(deliver).toHaveBeenCalledOnce();
  });

  it("резервный запуск обрабатывает очередь и замечает остановку таймера", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    rpc.mockResolvedValueOnce({ data: false });
    const response = await GET(new Request(URL, { headers: { authorization: "Bearer " + SECRET, "x-meder-monitor": "1" } }));
    expect(await response.json()).toMatchObject({ schedulerOk: false, healthy: false });
    expect(deliver).toHaveBeenCalledOnce();
  });

  it("сбой напоминаний не останавливает экстренные уведомления", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    reminders.mockRejectedValueOnce(new Error("unavailable"));
    const res = await call(`Bearer ${SECRET}`);
    expect((await res.json()).healthy).toBe(false);
    expect(deliver).toHaveBeenCalledOnce();
    expect(deliverTeam).toHaveBeenCalledOnce();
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
    expect(await res.json()).toEqual({
      attempted: 2,
      delivered: 1,
      team: { attempted: 1, delivered: 1 },
      photosRemoved: 0,
      health: HEALTHY,
      teamHealth: HEALTHY,
      healthy: true,
    });
    expect(deliver).toHaveBeenCalledTimes(1);
    expect(deliver).toHaveBeenCalledWith();
    expect(deliverTeam).toHaveBeenCalledWith();
    expect(send).not.toHaveBeenCalled();
  });

  it("очередь стоит: healthy false и одно предупреждение команде", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.stubEnv("TELEGRAM_ALERT_CHAT_ID", "-1001234");
    vi.spyOn(console, "error").mockImplementation(() => {});
    health.mockResolvedValue({ pending: 4, oldestPendingS: 20 * 60, failuresLastHour: 2 });
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect((await res.json()).healthy).toBe(false);
    expect(hit).toHaveBeenCalledWith("teamAlert", "outbox");
    expect(send).toHaveBeenCalledWith(-1001234, expect.stringContaining("не доходят"));

    hit.mockResolvedValue("limited");
    await call(`Bearer ${SECRET}`);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("предупреждение не дошло: лимит возвращается, и следующий запуск попробует снова", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.stubEnv("TELEGRAM_ALERT_CHAT_ID", "-1001234");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const stuck = { pending: 4, oldestPendingS: 20 * 60, failuresLastHour: 0 };
    health.mockResolvedValue(stuck);
    teamHealth.mockResolvedValue(stuck);
    await call(`Bearer ${SECRET}`);
    expect(refund).not.toHaveBeenCalled();
    send.mockResolvedValue(false);
    await call(`Bearer ${SECRET}`);
    expect(refund.mock.calls).toEqual([["teamAlert", "outbox"], ["teamAlert", "team-outbox"]]);
  });

  it("без TELEGRAM_ALERT_CHAT_ID предупреждение не отправляется, но healthy false остаётся", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.stubEnv("TELEGRAM_ALERT_CHAT_ID", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    health.mockResolvedValue({ pending: 0, oldestPendingS: 0, failuresLastHour: 1 });
    const res = await call(`Bearer ${SECRET}`);
    expect((await res.json()).healthy).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("сбой очереди команды не мешает повторам родителям, но красит запуск", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    deliverTeam.mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await call(`Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.delivered).toBe(1);
    expect(body.team).toEqual({ attempted: 0, delivered: 0, failed: true });
    expect(body.healthy).toBe(false);
  });

  it("застрявшая очередь команды: healthy false и своё предупреждение раз в час", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.stubEnv("TELEGRAM_ALERT_CHAT_ID", "-1001234");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    vi.spyOn(console, "error").mockImplementation(() => {});
    teamHealth.mockResolvedValue({ pending: 1, oldestPendingS: 20 * 60, failuresLastHour: 0 });
    const res = await call(`Bearer ${SECRET}`);
    const body = await res.json();
    expect(body.healthy).toBe(false);
    expect(body.teamHealth).toEqual({ pending: 1, oldestPendingS: 20 * 60, failuresLastHour: 0 });
    expect(hit).toHaveBeenCalledWith("teamAlert", "team-outbox");
    expect(hit).not.toHaveBeenCalledWith("teamAlert", "outbox");
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(-1001234, expect.stringContaining("браслетах не доходят"), {});
  });

  it("предупреждение об очереди команды — с картинкой, если сайт на https", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.stubEnv("TELEGRAM_ALERT_CHAT_ID", "-1001234");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://meder.example");
    vi.spyOn(console, "error").mockImplementation(() => {});
    teamHealth.mockResolvedValue({ pending: 1, oldestPendingS: 20 * 60, failuresLastHour: 0 });
    await call(`Bearer ${SECRET}`);
    expect(send).toHaveBeenCalledWith(-1001234, expect.stringContaining("Сбой Meder"), {
      image: "https://meder.example/telegram/team-alert.png",
    });
  });

  it("бот удалён из чата команды: сбой за час красит запуск", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.spyOn(console, "error").mockImplementation(() => {});
    teamHealth.mockResolvedValue({ pending: 0, oldestPendingS: 0, failuresLastHour: 1 });
    expect((await (await call(`Bearer ${SECRET}`)).json()).healthy).toBe(false);
  });

  it("не удалось проверить очередь команды — тоже сбой", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    vi.spyOn(console, "error").mockImplementation(() => {});
    teamHealth.mockRejectedValueOnce(new Error("db down"));
    const body = await (await call(`Bearer ${SECRET}`)).json();
    expect(body.healthy).toBe(false);
    expect(body.teamHealth).toBeNull();
  });

  it("при сбое очереди отвечает 503, чтобы планировщик показал ошибку", async () => {
    vi.stubEnv("CRON_SECRET", SECRET);
    deliver.mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await call(`Bearer ${SECRET}`)).status).toBe(503);
  });
});
