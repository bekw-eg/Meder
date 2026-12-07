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
vi.mock("@/lib/telegram/outbox", () => ({ scheduleTelegram: (...args: unknown[]) => scheduleTelegramMock(...args) }));

import { hasNotificationChats, notifyCall, notifyScan } from "@/lib/notify";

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
});
