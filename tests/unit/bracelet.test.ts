import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpcMock, scheduleTelegramMock, sendMessageMock, getUserByIdMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  scheduleTelegramMock: vi.fn(),
  sendMessageMock: vi.fn(async (chatId: number, text: string) => Boolean(chatId && text)),
  getUserByIdMock: vi.fn(async () => ({ data: { user: { email: "owner@example.com" } } })),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () =>
          table === "profiles"
            ? { maybeSingle: async () => ({ data: { telegram_chat_id: 111, display_name: "Айгерим" }, error: null }) }
            : Promise.resolve({ data: [], error: null }),
      }),
    }),
    rpc: rpcMock,
    auth: { admin: { getUserById: getUserByIdMock } },
  }),
}));
vi.mock("@/lib/telegram/api", () => ({
  isTelegramConfigured: () => true,
  sendMessage: sendMessageMock,
}));
vi.mock("@/lib/telegram/outbox", () => ({
  scheduleTelegram: (...args: unknown[]) => scheduleTelegramMock(...args),
  buildTelegramBatch: () => ({ batchId: "batch", jobs: [] }),
}));

import { matchCode, pickCodeRow, type CodeRow } from "@/lib/bracelet";
import { notifyLostBraceletScan, notifyTeamBracelet, teamChatId } from "@/lib/notify";
import { braceletTeamMessage, lostBraceletScanMessage } from "@/lib/telegram/messages";

const QR = "QrCodeAbcdefgh2345";
const BRACELET = "0123456789abcdef0123456789abcdef";

function row(overrides: Partial<CodeRow> = {}): CodeRow {
  return { public_code: QR, bracelet_code: BRACELET, bracelet_lost_since: null, is_active: true, ...overrides };
}

describe("код браслета и код QR", () => {
  it("браслет при владельце открывает карточку по обоим кодам", () => {
    expect(matchCode(row(), QR, "qr")).toBe("card");
    expect(matchCode(row(), BRACELET, "nfc")).toBe("bracelet");
    expect(matchCode(row(), BRACELET, "qr")).toBe("bracelet");
  });

  it("потерянный браслет даёт заглушку, а QR-наклейка работает", () => {
    const lost = row({ bracelet_lost_since: "2026-12-17T10:00:00Z" });
    expect(matchCode(lost, BRACELET, "nfc")).toBe("lostBracelet");
    expect(matchCode(lost, BRACELET, "qr")).toBe("lostBracelet");
    expect(matchCode(lost, QR, "qr")).toBe("card");
  });

  it("старые метки с кодом QR и пометкой NFC тоже получают заглушку", () => {
    const lost = row({ bracelet_lost_since: "2026-12-17T10:00:00Z" });
    expect(matchCode(lost, QR, "nfc")).toBe("lostBracelet");
    expect(matchCode(row(), QR, "nfc")).toBe("card");
  });

  it("отключённая карточка и чужой код не открываются", () => {
    expect(matchCode(row({ is_active: false }), QR, "qr")).toBeNull();
    expect(matchCode(row({ is_active: false }), BRACELET, "nfc")).toBeNull();
    expect(matchCode(row(), "SomeOtherCode12345", "qr")).toBeNull();
    expect(matchCode(null, QR, "qr")).toBeNull();
  });

  it("при совпадении кодов разных карточек код QR важнее", () => {
    const sticker = row({ public_code: "SharedCode1234567" });
    const bracelet = row({ public_code: "AnotherQr12345678", bracelet_code: "SharedCode1234567" });
    expect(pickCodeRow([bracelet, sticker], "SharedCode1234567")).toBe(sticker);
    expect(pickCodeRow([bracelet], "SharedCode1234567")).toBe(bracelet);
    expect(pickCodeRow([], QR)).toBeNull();
  });
});

describe("сообщения о браслете", () => {
  const at = new Date("2026-12-17T10:00:00Z");

  it("владельцу — на трёх языках, имя экранировано", () => {
    expect(lostBraceletScanMessage("<Али>", at, "ru")).toContain("потерянного браслета <b>&lt;Али&gt;</b>");
    expect(lostBraceletScanMessage("Ali", at, "en")).toContain("lost bracelet of <b>Ali</b>");
    expect(lostBraceletScanMessage("Әли", at, "kk")).toContain("<b>Әли</b> жоғалған білезігін");
  });

  it("команде — событие, владелец и карточка", () => {
    const params = { personName: "Али", ownerName: "Айгерим", ownerEmail: "a@example.com", cardId: "card-1" };
    expect(braceletTeamMessage("lost", params, at)).toContain("Браслет потерян");
    expect(braceletTeamMessage("found", params, at)).toContain("Браслет нашёлся");
    expect(braceletTeamMessage("scan", params, at)).toContain("Потерянный браслет открыли");
    expect(braceletTeamMessage("reissued", params, at)).toContain("Новый код браслета");
    expect(braceletTeamMessage("lost", params, at)).toContain("Владелец: Айгерим · a@example.com");
    expect(braceletTeamMessage("lost", { ...params, ownerName: null, ownerEmail: null }, at)).toContain("Владелец: —");
  });
});

describe("чат команды", () => {
  it("принимает только ненулевой целый id", () => {
    expect(teamChatId("-1001234567890")).toBe(-1001234567890);
    expect(teamChatId("")).toBeNull();
    expect(teamChatId(undefined)).toBeNull();
    expect(teamChatId("abc")).toBeNull();
    expect(teamChatId("0")).toBeNull();
  });
});

describe("уведомления о потерянном браслете", () => {
  const base = { cardId: "card-1", ownerId: "owner-1", personName: "Али" };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("TELEGRAM_ALERT_CHAT_ID", "-100500");
    rpcMock.mockResolvedValue({ data: 1, error: null });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("владельцу — всегда, команде — только с разрешения", async () => {
    await notifyLostBraceletScan({ ...base, notifyTeam: false });
    expect(scheduleTelegramMock).toHaveBeenCalledTimes(1);
    expect(scheduleTelegramMock.mock.calls[0][1]).toEqual([111]);
    expect(sendMessageMock).not.toHaveBeenCalled();

    await notifyLostBraceletScan({ ...base, notifyTeam: true });
    expect(sendMessageMock).toHaveBeenCalledTimes(1);
    expect(sendMessageMock.mock.calls[0][0]).toBe(-100500);
    expect(sendMessageMock.mock.calls[0][1]).toContain("owner@example.com");
  });

  it("команде не пишем сверх лимита и без настроенного чата", async () => {
    rpcMock.mockResolvedValue({ data: 99, error: null });
    await notifyLostBraceletScan({ ...base, notifyTeam: true });
    expect(sendMessageMock).not.toHaveBeenCalled();

    vi.stubEnv("TELEGRAM_ALERT_CHAT_ID", "");
    await notifyTeamBracelet({ event: "lost", ...base, ownerEmail: "a@example.com" });
    expect(sendMessageMock).not.toHaveBeenCalled();
  });

  it("почту владельца из действия не запрашивает повторно", async () => {
    await notifyTeamBracelet({ event: "lost", ...base, ownerEmail: "a@example.com" });
    expect(getUserByIdMock).not.toHaveBeenCalled();
    expect(sendMessageMock.mock.calls[0][1]).toContain("Айгерим · a@example.com");
  });
});
