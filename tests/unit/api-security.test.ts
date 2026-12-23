import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLocationScanToken, scanSessionHash } from "@/lib/scan-session";

const loadActiveCardMock = vi.fn();
const prepareLocationNotificationMock = vi.fn();
const deliverQueuedTelegramMock = vi.fn();
const notifyCallMock = vi.fn();
const notifySeizureMock = vi.fn();
const sendMessageMock = vi.fn();
const fromMock = vi.fn();
const rpcMock = vi.fn();
const hitLimitMock = vi.fn();
const refundLimitMock = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: (fn: () => void) => fn(),
  };
});
vi.mock("@/lib/public-card", () => ({
  loadActiveCard: (...args: unknown[]) => loadActiveCardMock(...args),
}));
vi.mock("@/lib/notify", () => ({
  prepareLocationNotification: (...args: unknown[]) => prepareLocationNotificationMock(...args),
  notifyCall: (...args: unknown[]) => notifyCallMock(...args),
  notifySeizure: (...args: unknown[]) => notifySeizureMock(...args),
}));
vi.mock("@/lib/rate-limit", () => ({
  clientKey: () => "client-1",
  hitLimit: (...args: unknown[]) => hitLimitMock(...args),
  refundLimit: (...args: unknown[]) => refundLimitMock(...args),
}));
vi.mock("@/lib/telegram/api", () => ({
  sendMessage: (...args: unknown[]) => sendMessageMock(...args),
}));
vi.mock("@/lib/telegram/outbox", () => ({
  deliverQueuedTelegram: (...args: unknown[]) => deliverQueuedTelegramMock(...args),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (...args: unknown[]) => fromMock(...args),
    rpc: (...args: unknown[]) => rpcMock(...args),
  }),
}));

import { POST as webhookPost } from "@/app/api/telegram/webhook/route";
import { POST as callPost } from "@/app/c/[code]/call/route";
import { POST as locationPost } from "@/app/c/[code]/location/route";
import { POST as seizurePost } from "@/app/c/[code]/seizure/route";

const SAMPLE_LOADED = {
  card: {
    id: "card-1",
    person_name: "Арман",
  },
  ownerId: "owner-1",
  seizureMinutes: 5,
  contacts: [{ name: "Мама", relation: "мама", phone: "+7 700 000 00 01", priority: 0 }],
};

const VALID_SCAN_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_COOKIE = "meder_scan=22222222-2222-4222-8222-222222222222";

/** Создаёт цепочечный mock-билдер для PostgREST-запросов Supabase. */
function makeChain(result: unknown) {
  const chain: Record<string, unknown> = {
    then: (resolve: (val: unknown) => void) => resolve(result),
  };
  for (const method of ["select", "update", "eq", "not", "is", "or", "gte", "gt", "maybeSingle"]) {
    chain[method] = vi.fn(() => chain);
  }
  return chain;
}

function makeJsonRequest(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: SESSION_COOKIE, ...headers },
    body: JSON.stringify(body),
  });
}

describe("Защита и rate-limit публичных API", () => {
  const prevWebhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;

  beforeEach(() => {
    vi.resetAllMocks();
    hitLimitMock.mockResolvedValue("allowed");
    loadActiveCardMock.mockResolvedValue(SAMPLE_LOADED);
    prepareLocationNotificationMock.mockResolvedValue({ batchId: "test-batch", jobs: [{ envelope: "test" }] });
    deliverQueuedTelegramMock.mockResolvedValue({ attempted: 1, delivered: 1 });
    notifyCallMock.mockResolvedValue("sent");
    notifySeizureMock.mockResolvedValue("sent");
    sendMessageMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (prevWebhookSecret === undefined) {
      delete process.env.TELEGRAM_WEBHOOK_SECRET;
    } else {
      process.env.TELEGRAM_WEBHOOK_SECRET = prevWebhookSecret;
    }
  });

  describe("POST /c/[code]/location", () => {
    const ctx = { params: Promise.resolve({ code: "abc" }) } as Parameters<typeof locationPost>[1];

    it("отклоняет невалидные координаты или scanId (400)", async () => {
      const res = await locationPost(
        makeJsonRequest("http://localhost/c/abc/location", { scanId: "not-a-uuid", lat: 999, lng: 0 }),
        ctx,
      );
      expect(res.status).toBe(400);
    });

    it("не принимает событие без сеанса сканирования", async () => {
      const request = makeJsonRequest("http://localhost/c/abc/location", { scanId: VALID_SCAN_ID, lat: 43, lng: 76 }, { Cookie: "" });
      expect((await locationPost(request, ctx)).status).toBe(403);
      expect(fromMock).not.toHaveBeenCalled();
    });

    it("возвращает 429 при превышении лимита с одного клиента — и не трогает журнал", async () => {
      hitLimitMock.mockResolvedValueOnce("limited");

      const res = await locationPost(
        makeJsonRequest("http://localhost/c/abc/location", {
          scanId: VALID_SCAN_ID,
          lat: 43.2389,
          lng: 76.8897,
        }),
        ctx,
      );
      expect(res.status).toBe(429);
      expect(await res.json()).toEqual({ error: "too_many" });
      expect(hitLimitMock).toHaveBeenCalledWith("location", "card-1", "client-1");
      expect(fromMock).not.toHaveBeenCalled();
      expect(prepareLocationNotificationMock).not.toHaveBeenCalled();
    });

    it("проверяет лимиты клиента, карточки и сеанс сканирования", async () => {
      const query = makeChain({ data: { lat: null }, error: null });
      fromMock.mockReturnValueOnce(query);
      rpcMock.mockResolvedValueOnce({ data: "saved", error: null });

      const res = await locationPost(
        makeJsonRequest("http://localhost/c/abc/location", { scanId: VALID_SCAN_ID, lat: 43.2389, lng: 76.8897 }),
        ctx,
      );
      expect(res.status).toBe(200);
      expect(hitLimitMock).toHaveBeenNthCalledWith(1, "location", "card-1", "client-1");
      expect(hitLimitMock).toHaveBeenNthCalledWith(2, "locationCard", "card-1");
      expect(query.eq).toHaveBeenCalledWith("scan_session_hash", scanSessionHash(new Headers({ Cookie: SESSION_COOKIE })));
      expect(prepareLocationNotificationMock).toHaveBeenCalledWith(expect.objectContaining({ cardId: "card-1" }));
      expect(rpcMock).toHaveBeenCalledWith("save_scan_location", expect.objectContaining({
        p_scan_id: VALID_SCAN_ID, p_jobs: [{ envelope: "test" }],
      }));
      expect(deliverQueuedTelegramMock).toHaveBeenCalledWith("test-batch");
      expect(await res.json()).toEqual({ delivery: "delivered" });
    });

    it("возвращает 409 при повторной отправке по тому же scanId", async () => {
      fromMock.mockReturnValueOnce(makeChain({ data: { lat: 43.2389 }, error: null }));

      const res = await locationPost(
        makeJsonRequest("http://localhost/c/abc/location", {
          scanId: VALID_SCAN_ID,
          lat: 43.2389,
          lng: 76.8897,
        }),
        ctx,
      );
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: "already_sent" });
      expect(prepareLocationNotificationMock).not.toHaveBeenCalled();
    });

    it("не сообщает о сохранении для неизвестного, чужого или просроченного открытия", async () => {
      fromMock.mockReturnValueOnce(makeChain({ data: null, error: null }));
      const res = await locationPost(makeJsonRequest("http://localhost/c/abc/location", {
        scanId: VALID_SCAN_ID, lat: 43, lng: 76,
      }), ctx);
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "scan_required" });
      expect(prepareLocationNotificationMock).not.toHaveBeenCalled();
    });

    it("не запускает доставку, если транзакция не сохранилась", async () => {
      fromMock.mockReturnValueOnce(makeChain({ data: { lat: null }, error: null }));
      rpcMock.mockResolvedValueOnce({ data: null, error: { code: "23502" } });
      const res = await locationPost(makeJsonRequest("http://localhost/c/abc/location", {
        scanId: VALID_SCAN_ID, lat: 43, lng: 76,
      }), ctx);
      expect(res.status).toBe(503);
      expect(deliverQueuedTelegramMock).not.toHaveBeenCalled();
    });

    it("503 при записи не сжигает квоту: повтор проходит, списано по одной попытке", async () => {
      // Счётчик как в rate_limit_hit: номер попытки в окне, возврат удаляет одну.
      const MAX: Record<string, number> = { location: 3, locationCard: 20 };
      const counts = new Map<string, number>();
      hitLimitMock.mockImplementation(async (name: string, ...parts: string[]) => {
        const key = [name, ...parts].join(":");
        const attempt = (counts.get(key) ?? 0) + 1;
        if (attempt <= MAX[name]) counts.set(key, attempt);
        return attempt <= MAX[name] ? "allowed" : "limited";
      });
      refundLimitMock.mockImplementation(async (name: string, ...parts: string[]) => {
        const key = [name, ...parts].join(":");
        counts.set(key, Math.max(0, (counts.get(key) ?? 0) - 1));
      });
      // Геопозиция не упирается в общий потолок срочных уведомлений.
      prepareLocationNotificationMock.mockResolvedValue({ batchId: "test-batch", jobs: [{ envelope: "test" }] });
      fromMock.mockImplementation(() => makeChain({ data: { lat: null }, error: null }));
      rpcMock
        .mockResolvedValueOnce({ data: null, error: { code: "57014" } })
        .mockResolvedValueOnce({ data: "saved", error: null });
      vi.spyOn(console, "error").mockImplementation(() => {});
      const send = () => locationPost(makeJsonRequest("http://localhost/c/abc/location", {
        scanId: VALID_SCAN_ID, lat: 43.2389, lng: 76.8897,
      }), ctx);

      const failed = await send();
      expect(failed.status).toBe(503);
      expect(await failed.json()).toEqual({ error: "unavailable" });
      expect(refundLimitMock).toHaveBeenCalledWith("location", "card-1", "client-1");
      expect(refundLimitMock).toHaveBeenCalledWith("locationCard", "card-1");
      expect(counts.get("location:card-1:client-1")).toBe(0);

      const retried = await send();
      expect(retried.status).toBe(200);
      expect(await retried.json()).toEqual({ delivery: "delivered" });
      expect(refundLimitMock).toHaveBeenCalledTimes(2);
      expect(counts.get("location:card-1:client-1")).toBe(1);
      expect(counts.get("locationCard:card-1")).toBe(1);
      expect(hitLimitMock).not.toHaveBeenCalledWith("urgentCard", expect.anything());
    });

    it("лимит клиента и 429 сохраняются: после трёх успешных отправок четвёртая отклонена", async () => {
      const counts = new Map<string, number>();
      hitLimitMock.mockImplementation(async (name: string, ...parts: string[]) => {
        const key = [name, ...parts].join(":");
        counts.set(key, (counts.get(key) ?? 0) + 1);
        return name === "location" && counts.get(key)! > 3 ? "limited" : "allowed";
      });
      fromMock.mockImplementation(() => makeChain({ data: { lat: null }, error: null }));
      rpcMock.mockResolvedValue({ data: "saved", error: null });
      const send = () => locationPost(makeJsonRequest("http://localhost/c/abc/location", {
        scanId: VALID_SCAN_ID, lat: 43, lng: 76,
      }), ctx);

      for (let i = 0; i < 3; i++) expect((await send()).status).toBe(200);
      const limited = await send();
      expect(limited.status).toBe(429);
      expect(await limited.json()).toEqual({ error: "too_many" });
      expect(refundLimitMock).not.toHaveBeenCalled();
    });

    it("без привязанного Telegram 503 возвращает только лимиты геопозиции", async () => {
      prepareLocationNotificationMock.mockResolvedValueOnce({ delivery: "not_linked" });
      fromMock.mockReturnValueOnce(makeChain({ data: { lat: null }, error: null }));
      rpcMock.mockResolvedValueOnce({ data: null, error: { code: "57014" } });
      vi.spyOn(console, "error").mockImplementation(() => {});
      const res = await locationPost(makeJsonRequest("http://localhost/c/abc/location", {
        scanId: VALID_SCAN_ID, lat: 43, lng: 76,
      }), ctx);
      expect(res.status).toBe(503);
      expect(refundLimitMock).toHaveBeenCalledWith("location", "card-1", "client-1");
      expect(refundLimitMock).toHaveBeenCalledWith("locationCard", "card-1");
      expect(refundLimitMock).not.toHaveBeenCalledWith("urgentCard", "card-1");
    });
  });

  describe("POST /c/[code]/call", () => {
    const ctx = { params: Promise.resolve({ code: "abc" }) } as Parameters<typeof callPost>[1];

    it("сверх лимита с одного клиента — 429 без отметки и уведомления", async () => {
      hitLimitMock.mockResolvedValueOnce("limited");
      const res = await callPost(
        makeJsonRequest("http://localhost/c/abc/call", { scanId: VALID_SCAN_ID, target: "103" }),
        ctx,
      );
      expect(res.status).toBe(429);
      expect(fromMock).not.toHaveBeenCalled();
      expect(notifyCallMock).not.toHaveBeenCalled();
    });

    it("не дублирует уведомление при повторном нажатии в рамках одного scanId", async () => {
      fromMock.mockReturnValueOnce(makeChain({ data: null, error: null }));

      const res = await callPost(
        makeJsonRequest("http://localhost/c/abc/call", { scanId: VALID_SCAN_ID, target: "103" }),
        ctx,
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ status: "already_noted" });
      expect(notifyCallMock).not.toHaveBeenCalled();
    });

    it("отмечает звонок один раз и отправляет уведомление", async () => {
      fromMock.mockReturnValueOnce(makeChain({ data: { id: VALID_SCAN_ID }, error: null }));

      const res = await callPost(
        makeJsonRequest("http://localhost/c/abc/call", { scanId: VALID_SCAN_ID, target: "contact" }),
        ctx,
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ status: "noted" });
      expect(notifyCallMock).toHaveBeenCalledWith(
        expect.objectContaining({ ownerId: "owner-1", target: "contact", contactName: "Мама" }),
      );
    });
  });

  describe("POST /c/[code]/seizure", () => {
    const ctx = { params: Promise.resolve({ code: "abc" }) } as Parameters<typeof seizurePost>[1];

    it("требует seconds при событии end (400)", async () => {
      const res = await seizurePost(
        makeJsonRequest("http://localhost/c/abc/seizure", { scanId: VALID_SCAN_ID, event: "end" }),
        ctx,
      );
      expect(res.status).toBe(400);
    });

    it("не отправляет уведомление повторно, если событие уже отмечено или start не было", async () => {
      fromMock.mockReturnValueOnce(makeChain({ data: null, error: null }));

      const res = await seizurePost(
        makeJsonRequest("http://localhost/c/abc/seizure", { scanId: VALID_SCAN_ID, event: "overdue" }),
        ctx,
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ status: "already_noted" });
      expect(notifySeizureMock).not.toHaveBeenCalled();
    });
  });

  describe("отметки звонка и таймера без cookie", () => {
    const ctx = { params: Promise.resolve({ code: "abc" }) } as Parameters<typeof callPost>[1] & Parameters<typeof seizurePost>[1];
    const session = "d".repeat(64);
    const events = [
      ["call", callPost, { target: "103" }, notifyCallMock],
      ["seizure", seizurePost, { event: "start" }, notifySeizureMock],
    ] as const;

    beforeEach(() => vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "unit-test-key"));
    afterEach(() => vi.unstubAllEnvs());

    it.each(events)("%s: подписанный токен страницы заменяет cookie", async (path, post, body, notify) => {
      const query = makeChain({ data: { id: VALID_SCAN_ID }, error: null });
      fromMock.mockReturnValueOnce(query);
      const token = createLocationScanToken("abc", VALID_SCAN_ID, session);
      const res = await post(
        makeJsonRequest(`http://localhost/c/abc/${path}`, { scanId: VALID_SCAN_ID, token, ...body }, { Cookie: "" }),
        ctx,
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ status: "noted" });
      expect(query.eq).toHaveBeenCalledWith("scan_session_hash", session);
      expect(notify).toHaveBeenCalledTimes(1);
    });

    it.each(events)("%s: чужой токен и запрос без сеанса отклоняются", async (path, post, body, notify) => {
      const foreign = createLocationScanToken("another-code", VALID_SCAN_ID, session);
      for (const token of [foreign, "подделка", undefined]) {
        const res = await post(
          makeJsonRequest(`http://localhost/c/abc/${path}`, { scanId: VALID_SCAN_ID, token, ...body }, { Cookie: "" }),
          ctx,
        );
        expect(res.status).toBe(403);
      }
      expect(fromMock).not.toHaveBeenCalled();
      expect(notify).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/telegram/webhook", () => {
    it("возвращает 403 при отсутствии или несовпадении секретного заголовка", async () => {
      process.env.TELEGRAM_WEBHOOK_SECRET = "super-secret-token";

      const noHeader = await webhookPost(
        makeJsonRequest("http://localhost/api/telegram/webhook", { update_id: 1 }),
      );
      expect(noHeader.status).toBe(403);

      const wrongLength = await webhookPost(
        makeJsonRequest(
          "http://localhost/api/telegram/webhook",
          { update_id: 1 },
          { "x-telegram-bot-api-secret-token": "short" },
        ),
      );
      expect(wrongLength.status).toBe(403);

      const wrongSecret = await webhookPost(
        makeJsonRequest(
          "http://localhost/api/telegram/webhook",
          { update_id: 1 },
          { "x-telegram-bot-api-secret-token": "wrong-secret-token" },
        ),
      );
      expect(wrongSecret.status).toBe(403);
    });

    it("принимает запрос с валидным секретным заголовком и игнорирует пустой апдейт", async () => {
      process.env.TELEGRAM_WEBHOOK_SECRET = "super-secret-token";

      const res = await webhookPost(
        makeJsonRequest(
          "http://localhost/api/telegram/webhook",
          { update_id: 1 },
          { "x-telegram-bot-api-secret-token": "super-secret-token" },
        ),
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    });

    it("при временной ошибке привязки позволяет Telegram повторить апдейт", async () => {
      process.env.TELEGRAM_WEBHOOK_SECRET = "super-secret-token";
      rpcMock.mockReturnValue({ single: async () => ({ data: null, error: { code: "57014" } }) });
      const res = await webhookPost(makeJsonRequest(
        "http://localhost/api/telegram/webhook",
        { message: { chat: { id: 123, type: "private" }, text: "/start sampleLinkToken12345" } },
        { "x-telegram-bot-api-secret-token": "super-secret-token" },
      ));
      expect(res.status).toBe(503);
      expect(sendMessageMock).not.toHaveBeenCalled();
    });
  });
});
