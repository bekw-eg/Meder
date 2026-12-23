import { beforeEach, describe, expect, it, vi } from "vitest";
import { createLocationScanToken } from "@/lib/scan-session";

const { rpc, hit, refund, schedule, deliver } = vi.hoisted(() => ({
  rpc: vi.fn(), hit: vi.fn(), refund: vi.fn(), schedule: vi.fn(), deliver: vi.fn(),
}));

vi.mock("next/server", async () => ({
  ...(await vi.importActual<typeof import("next/server")>("next/server")),
  after: (fn: () => void) => fn(),
}));
vi.mock("@/lib/public-card", () => ({
  loadActiveCard: async () => ({ ownerId: "owner-1", card: { id: "card-1", person_name: "Арман" } }),
}));
vi.mock("@/lib/rate-limit", () => ({
  clientKey: () => "client-1", hitLimit: hit, hitLimitStrict: hit, refundLimit: refund,
}));
vi.mock("@/lib/telegram/api", () => ({ isTelegramConfigured: () => true }));
vi.mock("@/lib/telegram/outbox", () => ({
  buildTelegramBatch: (_card: string, chats: number[]) => ({ batchId: "batch", jobs: chats.map(chat_id => ({ chat_id })) }),
  deliverQueuedTelegram: deliver,
  scheduleTelegram: schedule,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: (_name: string, args: unknown) => ({ throwOnError: () => rpc(args) }),
    from: (table: string) => {
      const data = table === "profiles" ? { telegram_chat_id: 10, notification_locale: "ru" } : [{ chat_id: 20 }];
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "order", "single"]) chain[name] = () => chain;
      chain.throwOnError = async () => ({ data });
      return chain;
    },
  }),
}));

import { visitorRescue } from "@/lib/rescue-server";

const code = "rescue-demo-code-1234";
const scan = "22222222-2222-4222-8222-222222222222";
const key = "a".repeat(32);
type Call = { p_input: { action: string; id?: string }; p_jobs: { chat_id: number }[] };

function incident(id: string, notified = 0) {
  return { id, started_at: "s", expires_at: "e", acknowledged_at: null, leaving_at: null, closed_at: null,
    geo: null, notified_count: notified, messages: [{ side: "visitor", text: "вход", at: "s", key }] };
}

function start() {
  const token = createLocationScanToken(code, scan, "f".repeat(64));
  return visitorRescue(new Request("https://example.test", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ scan, token, command: { action: "start", key, text: "вход" } }),
  }), code);
}

/** Счётчики лимитов, которые остались списанными после запроса. */
function spent() {
  const names = hit.mock.calls.map(([name]) => name as string);
  for (const [name] of refund.mock.calls) names.splice(names.indexOf(name as string), 1);
  return names;
}
const starts = () => rpc.mock.calls.map(([args]) => args as Call).filter(call => call.p_input.action === "start");

describe("Meder Rescue: лимиты начала чата", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "isolated-test-key");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test");
    hit.mockResolvedValue("allowed");
    deliver.mockResolvedValue({ attempted: 0, delivered: 0 });
    schedule.mockResolvedValue(undefined);
    // Обычный путь: чата ещё нет, start создаёт его с переданным id.
    rpc.mockImplementation(async ({ p_input, p_jobs }: Call) => ({
      data: p_input.action === "read" ? {} : { incident: incident(p_input.id!, p_jobs.length) },
    }));
  });

  it("новый чат списывает попытку и уведомляет всех получателей", async () => {
    const res = await start();
    expect(res.status).toBe(200);
    expect((await res.json()).incident.queued).toBe(true);
    expect(spent()).toContain("rescue");
    expect(refund).not.toHaveBeenCalled();
    expect(starts()[0].p_jobs.map(job => job.chat_id)).toEqual([10, 20]);
    expect(schedule).not.toHaveBeenCalled();
  });

  it("повтор того же запроса после обрыва связи не тратит попытку", async () => {
    rpc.mockResolvedValue({ data: { incident: incident("existing", 2) } });
    // Попытки уже кончились: своё обращение всё равно должно открыться.
    hit.mockResolvedValue("limited");
    const res = await start();
    expect(res.status).toBe(200);
    expect((await res.json()).incident.id).toBe("existing");
    expect(hit).not.toHaveBeenCalled();
  });

  it("одновременный повтор возвращает лишнюю попытку", async () => {
    rpc.mockImplementation(async ({ p_input }: Call) => ({
      data: p_input.action === "read" ? {} : { incident: incident("first-request", 2) },
    }));
    expect((await start()).status).toBe(200);
    expect(spent()).toEqual([]);
  });

  it("сбой базы возвращает все списанные попытки", async () => {
    rpc.mockImplementation(async ({ p_input }: Call) => {
      if (p_input.action === "read") return { data: {} };
      throw new Error("database unavailable");
    });
    await expect(start()).rejects.toThrow("database unavailable");
    expect(hit).toHaveBeenCalled();
    expect(spent()).toEqual([]);
  });

  it("отклонённое базой обращение не тратит попытку", async () => {
    rpc.mockImplementation(async ({ p_input }: Call) => ({ data: p_input.action === "read" ? {} : { error: "scan" } }));
    expect((await start()).status).toBe(403);
    expect(spent()).toEqual([]);
  });

  it("недействительное открытие отклоняется до списания лимитов", async () => {
    rpc.mockResolvedValue({ data: { error: "scan" } });
    expect((await start()).status).toBe(403);
    expect(hit).not.toHaveBeenCalled();
  });

  it("сверх потолка уведомлений чат открывается, семья получает одно предупреждение", async () => {
    hit.mockImplementation(async (name: string) => name === "rescueAlerts" ? "first_over" : "allowed");
    const first = await start();
    expect(first.status).toBe(200);
    // Интерфейс честно покажет, что уведомления в Telegram нет.
    expect((await first.json()).incident.queued).toBe(false);
    expect(starts()[0].p_jobs).toEqual([]);
    expect(schedule).toHaveBeenCalledTimes(1);
    const [cardId, chats, payload] = schedule.mock.calls[0];
    expect([cardId, chats]).toEqual(["card-1", [10, 20]]);
    expect(payload.text).toContain("Арман");
    expect(payload.text).toContain("https://example.test/dashboard#rescue");

    hit.mockImplementation(async (name: string) => name === "rescueAlerts" ? "limited" : "allowed");
    expect((await start()).status).toBe(200);
    expect(schedule).toHaveBeenCalledTimes(1);
  });

  it("сбой предупреждения семье не мешает открыть чат", async () => {
    hit.mockImplementation(async (name: string) => name === "rescueAlerts" ? "first_over" : "allowed");
    schedule.mockRejectedValue(new Error("queue unavailable"));
    expect((await start()).status).toBe(200);
  });

  it("лимит одного адреса сохраняется", async () => {
    hit.mockImplementation(async (name: string) => name === "rescue" ? "limited" : "allowed");
    const res = await start();
    expect(res.status).toBe(429);
    expect(starts()).toEqual([]);
    expect(refund).not.toHaveBeenCalled();
  });

  it("при предельном числе чатов на карточку попытка адреса возвращается", async () => {
    hit.mockImplementation(async (name: string) => name === "rescueCard" ? "limited" : "allowed");
    expect((await start()).status).toBe(429);
    expect(starts()).toEqual([]);
    expect(refund.mock.calls.map(([name]) => name)).toEqual(["rescue"]);
  });

  it("ошибка счётчика закрывает создание чата и не считается лимитом", async () => {
    hit.mockImplementation(async (name: string) => name === "rescueCard" ? "error" : "allowed");
    expect((await start()).status).toBe(503);
    expect(starts()).toEqual([]);
    expect(refund.mock.calls.map(([name]) => name)).toEqual(["rescue"]);
  });
});
