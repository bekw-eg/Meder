import { beforeEach, describe, expect, it, vi } from "vitest";

const rpcMock = vi.fn();
const sendMessageMock = vi.fn();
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
  sendMessage: (...args: unknown[]) => sendMessageMock(...args),
  sendLocation: vi.fn(),
}));

import { notifyScan } from "@/lib/notify";

describe("notifyScan — тихие и срочные уведомления", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpcMock.mockResolvedValue({ data: true, error: null });
    sendMessageMock.mockResolvedValue(true);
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
    expect(sendMessageMock).toHaveBeenCalledTimes(2);
    expect(sendMessageMock).toHaveBeenCalledWith(
      111,
      expect.stringContaining("тихое уведомление"),
      { silent: true },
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

    expect(rpcMock).not.toHaveBeenCalled();
    expect(sendMessageMock).toHaveBeenCalledTimes(2);
    expect(sendMessageMock).toHaveBeenCalledWith(
      111,
      expect.stringContaining("Режим «Пропал»"),
      { silent: false },
    );
    expect(sendMessageMock).toHaveBeenCalledWith(
      222,
      expect.stringContaining("Режим «Пропал»"),
      { silent: false },
    );
  });
});
