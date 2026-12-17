import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpcMock, scheduleTelegramMock, scheduleTeamMessageMock, getUserByIdMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  scheduleTelegramMock: vi.fn(),
  scheduleTeamMessageMock: vi.fn<(cardId: string, chatId: number, text: string, image?: string | null) => Promise<void>>(async (cardId, chatId, text) => {
    if (!cardId || !chatId || !text) throw new Error("bad team message");
  }),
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
vi.mock("@/lib/telegram/api", () => ({ isTelegramConfigured: () => true }));
vi.mock("@/lib/telegram/outbox", () => ({
  scheduleTelegram: (...args: unknown[]) => scheduleTelegramMock(...args),
  buildTelegramBatch: () => ({ batchId: "batch", jobs: [] }),
}));
vi.mock("@/lib/telegram/team-outbox", () => ({ scheduleTeamMessage: scheduleTeamMessageMock }));

import {
  BRACELET_GRACE_MINUTES,
  braceletBlockAt,
  braceletRemainingMs,
  braceletState,
  matchCode,
  minutesUntil,
  pickCodeRow,
  type CodeRow,
} from "@/lib/bracelet";
import { notifyLostBraceletScan, notifyTeamBracelet, teamChatId } from "@/lib/notify";
import { braceletTeamMessage, lostBraceletScanMessage, teamOutboxAlertMessage } from "@/lib/telegram/messages";

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

const QR = "QrCodeAbcdefgh2345";
const BRACELET = "0123456789abcdef0123456789abcdef";
const LOST_AT = "2026-12-17T10:00:00.000Z";
const DURING_GRACE = new Date("2026-12-17T10:29:59.000Z");
const AFTER_GRACE = new Date("2026-12-17T10:30:00.000Z");

function row(overrides: Partial<CodeRow> = {}): CodeRow {
  return { public_code: QR, bracelet_code: BRACELET, bracelet_lost_since: null, is_active: true, ...overrides };
}

describe("30 минут до блокировки браслета", () => {
  it("остаток для отсчёта в кабинете и минуты для сообщений", () => {
    expect(braceletRemainingMs(null)).toBe(0);
    expect(braceletRemainingMs(LOST_AT, DURING_GRACE)).toBe(1000);
    expect(braceletRemainingMs(LOST_AT, AFTER_GRACE)).toBe(0);
    expect(braceletRemainingMs(LOST_AT, new Date("2026-12-17T11:00:00Z"))).toBe(0);
    const until = new Date("2026-12-17T10:30:00Z");
    expect(minutesUntil(until, new Date("2026-12-17T10:05:00Z"))).toBe(25);
    expect(minutesUntil(until, new Date("2026-12-17T10:04:30Z"))).toBe(26);
    expect(minutesUntil(until, DURING_GRACE)).toBe(1);
  });

  it("блокировка ровно через 30 минут после отметки", () => {
    expect(BRACELET_GRACE_MINUTES).toBe(30);
    expect(braceletBlockAt(LOST_AT).toISOString()).toBe("2026-12-17T10:30:00.000Z");
    expect(braceletState(null)).toBe("ok");
    expect(braceletState(LOST_AT, DURING_GRACE)).toBe("pending");
    expect(braceletState(LOST_AT, AFTER_GRACE)).toBe("blocked");
  });
});

describe("код браслета и код QR", () => {
  it("браслет при владельце открывает карточку по обоим кодам", () => {
    expect(matchCode(row(), QR, "qr")).toBe("card");
    expect(matchCode(row(), BRACELET, "nfc")).toBe("bracelet");
    expect(matchCode(row(), BRACELET, "qr")).toBe("bracelet");
  });

  it("первые 30 минут после отметки браслет ещё открывает карточку", () => {
    const lost = row({ bracelet_lost_since: LOST_AT });
    expect(matchCode(lost, BRACELET, "nfc", DURING_GRACE)).toBe("braceletLostPending");
    expect(matchCode(lost, QR, "nfc", DURING_GRACE)).toBe("braceletLostPending");
    expect(matchCode(lost, QR, "qr", DURING_GRACE)).toBe("card");
  });

  it("после 30 минут — заглушка, а QR-наклейка работает", () => {
    const lost = row({ bracelet_lost_since: LOST_AT });
    expect(matchCode(lost, BRACELET, "nfc", AFTER_GRACE)).toBe("lostBracelet");
    expect(matchCode(lost, BRACELET, "qr", AFTER_GRACE)).toBe("lostBracelet");
    expect(matchCode(lost, QR, "qr", AFTER_GRACE)).toBe("card");
  });

  it("старые метки с кодом QR и пометкой NFC тоже блокируются", () => {
    const lost = row({ bracelet_lost_since: LOST_AT });
    expect(matchCode(lost, QR, "nfc", AFTER_GRACE)).toBe("lostBracelet");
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
  const at = new Date("2026-12-17T10:05:00Z");
  const until = new Date("2026-12-17T10:30:00Z");

  it("владельцу — на трёх языках, имя экранировано", () => {
    expect(lostBraceletScanMessage("<Али>", at, "ru")).toContain("потерянного браслета <b>&lt;Али&gt;</b>");
    expect(lostBraceletScanMessage("Ali", at, "en")).toContain("lost bracelet of <b>Ali</b>");
    expect(lostBraceletScanMessage("Әли", at, "kk")).toContain("<b>Әли</b> жоғалған білезігін");
  });

  it("в первые 30 минут — срочно и со временем блокировки на трёх языках", () => {
    const ru = lostBraceletScanMessage("Али", at, "ru", until);
    expect(ru).toContain("Срочно");
    expect(ru).toContain("заблокируется в");
    expect(lostBraceletScanMessage("Ali", at, "en", until)).toContain("will be blocked at");
    expect(lostBraceletScanMessage("Әли", at, "kk", until)).toContain("бұғатталады");
    expect(ru).toContain("До блокировки осталось 25 мин");
    expect(lostBraceletScanMessage("Ali", at, "en", until)).toContain("25 min left");
    expect(lostBraceletScanMessage("Әли", at, "kk", until)).toContain("25 мин қалды");
    for (const locale of ["ru", "en", "kk"] as const) {
      expect(lostBraceletScanMessage("Али", at, locale, until)).not.toContain("{");
    }
  });

  it("команде — событие, владелец, карточка и время блокировки", () => {
    const params = { personName: "Али", ownerName: "Айгерим", ownerEmail: "a@example.com", cardId: "card-1" };
    expect(braceletTeamMessage("lost", params, at)).toContain("Браслет потерян");
    expect(braceletTeamMessage("found", params, at)).toContain("Браслет нашёлся");
    expect(braceletTeamMessage("scan", params, at)).toContain("Данные скрыты");
    expect(braceletTeamMessage("reissued", params, at)).toContain("Новый код браслета");
    expect(braceletTeamMessage("lost", params, at)).toContain("Владелец: Айгерим · a@example.com");
    expect(braceletTeamMessage("lost", { ...params, ownerName: null, ownerEmail: null }, at)).toContain("Владелец: —");
    expect(braceletTeamMessage("lost", { ...params, blockAt: until }, at)).toContain("заблокируется в");
    expect(braceletTeamMessage("scan", { ...params, blockAt: until }, at)).not.toContain("Данные скрыты");
    expect(braceletTeamMessage("lost", { ...params, blockAt: until }, at)).toContain("осталось 25 мин");
  });

  it("без эмодзи: заголовок — жирным текстом", () => {
    const params = { personName: "Али", ownerName: "Айгерим", ownerEmail: "a@example.com", cardId: "card-1", blockAt: until };
    const all = [
      ...(["ru", "en", "kk"] as const).flatMap((locale) => [
        lostBraceletScanMessage("Али", at, locale),
        lostBraceletScanMessage("Али", at, locale, until),
      ]),
      ...(["lost", "found", "reissued", "scan"] as const).map((event) => braceletTeamMessage(event, params, at)),
      teamOutboxAlertMessage({ pending: 2, oldestPendingS: 1200, failuresLastHour: 1 }, at),
      teamOutboxAlertMessage(null, at),
    ];
    for (const text of all) {
      expect(text).not.toMatch(EMOJI);
      expect(text.startsWith("<b>")).toBe(true);
    }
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
  const blocked = { ...base, blockAt: "2000-01-01T00:00:00.000Z" };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("TELEGRAM_ALERT_CHAT_ID", "-100500");
    rpcMock.mockResolvedValue({ data: 1, error: null });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("владельцу — всегда, команде — через очередь и только с разрешения", async () => {
    await notifyLostBraceletScan({ ...blocked, notifyTeam: false });
    expect(scheduleTelegramMock).toHaveBeenCalledTimes(1);
    expect(scheduleTelegramMock.mock.calls[0][1]).toEqual([111]);
    expect(scheduleTelegramMock.mock.calls[0][2].text).toContain("Данные карточки остались скрыты");
    expect(scheduleTeamMessageMock).not.toHaveBeenCalled();

    await notifyLostBraceletScan({ ...blocked, notifyTeam: true });
    expect(scheduleTeamMessageMock).toHaveBeenCalledTimes(1);
    const [cardId, chatId, text] = scheduleTeamMessageMock.mock.calls[0];
    expect(cardId).toBe("card-1");
    expect(chatId).toBe(-100500);
    expect(text).toContain("owner@example.com");
  });

  it("в первые 30 минут владелец узнаёт, когда браслет заблокируется", async () => {
    const future = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await notifyLostBraceletScan({ ...blocked, blockAt: future, notifyTeam: true });
    expect(scheduleTelegramMock.mock.calls[0][2].text).toContain("заблокируется в");
    expect(scheduleTeamMessageMock.mock.calls[0][2]).toContain("заблокируется в");
  });

  it("картинки: срочная в первые 30 минут, обычная после блокировки; без https — без картинки", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    await notifyLostBraceletScan({ ...blocked, notifyTeam: true });
    expect(scheduleTelegramMock.mock.calls[0][2].image).toBeUndefined();
    expect(scheduleTeamMessageMock.mock.calls[0][3]).toBeNull();

    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://meder.example");
    scheduleTelegramMock.mockClear();
    scheduleTeamMessageMock.mockClear();
    await notifyLostBraceletScan({ ...blocked, notifyTeam: true });
    expect(scheduleTelegramMock.mock.calls[0][2].image).toBe("https://meder.example/telegram/bracelet-lost.png");
    expect(scheduleTeamMessageMock.mock.calls[0][3]).toBe("https://meder.example/telegram/bracelet-tap.png");

    scheduleTelegramMock.mockClear();
    const future = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await notifyLostBraceletScan({ ...blocked, blockAt: future, notifyTeam: false });
    expect(scheduleTelegramMock.mock.calls[0][2].image).toBe("https://meder.example/telegram/bracelet-urgent.png");
  });

  it("команде не пишем сверх лимита и без настроенного чата", async () => {
    rpcMock.mockResolvedValue({ data: 99, error: null });
    await notifyLostBraceletScan({ ...blocked, notifyTeam: true });
    expect(scheduleTeamMessageMock).not.toHaveBeenCalled();

    vi.stubEnv("TELEGRAM_ALERT_CHAT_ID", "");
    await notifyTeamBracelet({ event: "lost", ...base, ownerEmail: "a@example.com" });
    expect(scheduleTeamMessageMock).not.toHaveBeenCalled();
  });

  it("почту владельца из действия не запрашивает повторно", async () => {
    await notifyTeamBracelet({ event: "lost", ...base, ownerEmail: "a@example.com" });
    expect(getUserByIdMock).not.toHaveBeenCalled();
    expect(scheduleTeamMessageMock.mock.calls[0][2]).toContain("Айгерим · a@example.com");
  });

  it("сбой очереди команды не ломает уведомление владельцу", async () => {
    scheduleTeamMessageMock.mockRejectedValueOnce(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(notifyLostBraceletScan({ ...blocked, notifyTeam: true })).resolves.toBeUndefined();
    expect(scheduleTelegramMock).toHaveBeenCalledTimes(1);
  });
});
