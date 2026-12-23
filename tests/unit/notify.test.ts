import { beforeEach, describe, expect, it, vi } from "vitest";

const rpcMock = vi.fn();
const scheduleTelegramMock = vi.fn();
const isTelegramConfiguredMock = vi.fn(() => true);

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () =>
          table === "profiles"
            ? { maybeSingle: async () => ({ data: { telegram_chat_id: 111 }, error: null }) }
            : Promise.resolve({ data: [{ chat_id: 222 }], error: null }),
      }),
    }),
    rpc: rpcMock,
  }),
}));
vi.mock("@/lib/telegram/api", () => ({
  isTelegramConfigured: () => isTelegramConfiguredMock(),
}));
vi.mock("@/lib/telegram/outbox", () => ({
  scheduleTelegram: (...args: unknown[]) => scheduleTelegramMock(...args),
  buildTelegramBatch: (cardId: string, chats: number[]) => ({ batchId: "batch", jobs: chats.map((c) => ({ chat_id: c, card_id: cardId })) }),
}));

import {
  hasNotificationChats,
  notifyCall,
  notifyPinFailures,
  notifyScan,
  prepareLocationNotification,
} from "@/lib/notify";

describe("notifyScan — тихие и срочные уведомления", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpcMock.mockResolvedValue({ data: true, error: null });
    scheduleTelegramMock.mockResolvedValue(undefined);
  });

  it("сохранённой привязки недостаточно, если бот не настроен на сервере", async () => {
    isTelegramConfiguredMock.mockReturnValueOnce(false);
    await expect(hasNotificationChats("owner-1")).resolves.toBe(false);
  });

  it("обычное публичное открытие: проверяет антидребезг и шлёт тихое сообщение", async () => {
    await notifyScan({
      cardId: "card-1",
      ownerId: "owner-1",
      personName: "Арман",
      level: "public",
      missing: false,
    });

    expect(rpcMock).toHaveBeenCalledWith("claim_scan_notification", { p_card_id: "card-1", p_seconds: 60 });
    expect(scheduleTelegramMock).toHaveBeenCalledExactlyOnceWith(
      "card-1", [111, 222], { text: expect.stringContaining("тихое уведомление"), silent: true },
    );
  });

  it("режим «Пропал»: обходит антидребезг и шлёт срочное сообщение со звуком", async () => {
    await notifyScan({
      cardId: "card-1",
      ownerId: "owner-1",
      personName: "Арман",
      level: "public",
      missing: true,
    });

    // Антидребезг не нужен, но срочное уведомление идёт под потолком на карточку.
    expect(rpcMock).not.toHaveBeenCalledWith("claim_scan_notification", expect.anything());
    expect(rpcMock).toHaveBeenCalledWith("rate_limit_hit", { p_key: "urgentCard:card-1", p_max: 30, p_window_s: 3600 });
    expect(scheduleTelegramMock).toHaveBeenCalledExactlyOnceWith(
      "card-1", [111, 222], { text: expect.stringContaining("Режим «Пропал»"), silent: false },
    );
  });

  it("потолок срочных: первая тревога сверх лимита — одно предупреждение, дальше тишина", async () => {
    const call = { cardId: "card-1", ownerId: "owner-1", personName: "Арман", target: "103" as const, contactName: null };

    rpcMock.mockResolvedValueOnce({ data: 31, error: null });
    await notifyCall(call);
    expect(scheduleTelegramMock).toHaveBeenCalledExactlyOnceWith(
      "card-1", [111, 222], { text: expect.stringContaining("слишком много срочных событий") },
    );

    scheduleTelegramMock.mockClear();
    rpcMock.mockResolvedValueOnce({ data: 32, error: null });
    await notifyCall(call);
    expect(scheduleTelegramMock).not.toHaveBeenCalled();
  });

  it("сбой счётчика не глушит тревогу (fail open)", async () => {
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: "db down" } });
    await notifyCall({ cardId: "card-1", ownerId: "owner-1", personName: "Арман", target: "103", contactName: null });
    expect(scheduleTelegramMock).toHaveBeenCalledWith(
      "card-1", [111, 222], { text: expect.stringContaining("вызывает 103") },
    );
  });

  it("доля клиента: сверх неё событие не тратит общий потолок карточки", async () => {
    rpcMock.mockResolvedValueOnce({ data: 9, error: null }); // urgentClient: 9 > 8
    await notifyCall({
      cardId: "card-1", ownerId: "owner-1", personName: "Арман", target: "103", contactName: null, client: "abc",
    });
    expect(rpcMock).toHaveBeenCalledExactlyOnceWith("rate_limit_hit", {
      p_key: "urgentClient:card-1:abc", p_max: 8, p_window_s: 3600,
    });
    expect(scheduleTelegramMock).not.toHaveBeenCalled();
  });

  it.each(["emergency", "medic"] as const)("открытие медданных (%s) нельзя заглушить другими срочными событиями", async (level) => {
    // Доля клиента и общий потолок уже израсходованы таймером и звонками.
    rpcMock.mockImplementation(async (_name: string, args: { p_key: string }) =>
      ({ data: args.p_key.startsWith("urgent") ? 99 : 1, error: null }));
    await notifyScan({ cardId: "card-1", ownerId: "owner-1", personName: "Арман", level, client: "abc" });
    expect(rpcMock).toHaveBeenCalledExactlyOnceWith("rate_limit_hit", { p_key: "medicalCard:card-1", p_max: 30, p_window_s: 3600 });
    expect(scheduleTelegramMock).toHaveBeenCalledExactlyOnceWith(
      "card-1", [111, 222], { text: expect.stringContaining(level === "medic" ? "ПИН-кодом медика" : "экстренный доступ"), silent: false },
    );
  });

  it("поток открытий медданных: одно предупреждение, дальше тишина", async () => {
    const open = { cardId: "card-1", ownerId: "owner-1", personName: "Арман", level: "emergency" as const };
    rpcMock.mockResolvedValueOnce({ data: 31, error: null });
    await notifyScan(open);
    rpcMock.mockResolvedValueOnce({ data: 32, error: null });
    await notifyScan(open);
    expect(scheduleTelegramMock).toHaveBeenCalledExactlyOnceWith(
      "card-1", [111, 222], { text: expect.stringContaining("слишком много срочных событий") },
    );
  });

  it("геопозицию нельзя заглушить общим потолком срочных уведомлений", async () => {
    rpcMock.mockResolvedValue({ data: 99, error: null });
    const prepared = await prepareLocationNotification({
      cardId: "card-1", ownerId: "owner-1", personName: "Арман", lat: 43.2, lng: 76.9, accuracyM: 20,
    });
    expect(prepared).toMatchObject({ batchId: "batch" });
    expect(rpcMock).not.toHaveBeenCalledWith("rate_limit_hit", expect.objectContaining({ p_key: "urgentCard:card-1" }));
  });

  it("неверные ПИН: одно предупреждение владельцу в час", async () => {
    await notifyPinFailures({ cardId: "card-1", ownerId: "owner-1", personName: "Арман", attempts: 5 });
    expect(rpcMock).toHaveBeenCalledWith("rate_limit_hit", { p_key: "pinAlert:card-1", p_max: 1, p_window_s: 3600 });
    expect(scheduleTelegramMock).toHaveBeenCalledWith("card-1", [111, 222], { text: expect.stringContaining("неверный ПИН") });

    scheduleTelegramMock.mockClear();
    rpcMock.mockResolvedValueOnce({ data: 2, error: null });
    await notifyPinFailures({ cardId: "card-1", ownerId: "owner-1", personName: "Арман", attempts: 6 });
    expect(scheduleTelegramMock).not.toHaveBeenCalled();
  });
});
