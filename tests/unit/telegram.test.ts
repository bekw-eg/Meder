import { afterEach, describe, expect, it, vi } from "vitest";
import { sendMessage, sendMessageResult } from "@/lib/telegram/api";
import { callMessage, escapeHtml, locationMessage, mapUrl, scanMessage } from "@/lib/telegram/messages";
import { parseCommand, parseUpdate } from "@/lib/telegram/updates";

const CODE = "AbCdEfGhJkMnPqRsTuVwXyZ2";

describe("команды бота", () => {
  it("/start с кодом", () => {
    expect(parseCommand(`/start ${CODE}`)).toEqual({ kind: "start", code: CODE });
    expect(parseCommand(`/start@MederBot ${CODE}`)).toEqual({ kind: "start", code: CODE });
  });

  it("/start без кода или с мусором", () => {
    expect(parseCommand("/start")).toEqual({ kind: "start", code: null });
    expect(parseCommand("/start <script>")).toEqual({ kind: "start", code: null });
    expect(parseCommand("/start short")).toEqual({ kind: "start", code: null });
  });

  it("/stop и прочее", () => {
    expect(parseCommand("/stop")).toEqual({ kind: "stop" });
    expect(parseCommand("привет")).toEqual({ kind: "other" });
  });

  it("разбирает апдейт и игнорирует не-текст", () => {
    expect(parseUpdate({ message: { chat: { id: 42, type: "private" }, text: "/stop" } })).toEqual({
      chatId: 42,
      chatType: "private",
      command: { kind: "stop" },
    });
    expect(parseUpdate({ message: { chat: { id: 42 }, photo: [] } })).toBeNull();
    expect(parseUpdate({ edited_message: {} })).toBeNull();
    expect(parseUpdate(null)).toBeNull();
    expect(parseUpdate("x")).toBeNull();
  });
});

describe("тексты уведомлений", () => {
  const at = new Date("2026-12-01T07:30:00Z"); // 12:30 по Астане (UTC+5)

  it("экранирует HTML в имени", () => {
    expect(escapeHtml("<b>&")).toBe("&lt;b&gt;&amp;");
    expect(scanMessage("<Арман>", at, "public")).toContain("&lt;Арман&gt;");
  });

  it("показывает время по Астане", () => {
    expect(scanMessage("Арман", at, "public")).toContain("01.12.2026 12:30");
  });

  it("отличает доступ медика", () => {
    expect(scanMessage("Арман", at, "medic")).toContain("ПИН-кодом медика");
    expect(scanMessage("Арман", at, "public")).not.toContain("медика");
  });

  it("режим «Пропал»: обычное открытие — срочный текст, медик — без изменений", () => {
    const text = scanMessage("<Арман>", at, "public", true);
    expect(text).toContain("Режим «Пропал»");
    expect(text).toContain("&lt;Арман&gt;");
    expect(text).not.toContain("тихое");
    expect(scanMessage("Арман", at, "medic", true)).toBe(scanMessage("Арман", at, "medic"));
  });

  it("экстренный доступ — срочное сообщение, отличное от ПИН", () => {
    const text = scanMessage("<Арман>", at, "emergency");
    expect(text).toContain("Срочно");
    expect(text).toContain("экстренный доступ");
    expect(text).toContain("&lt;Арман&gt;");
    expect(text).toContain("01.12.2026 12:30");
    expect(text).not.toContain("ПИН");
  });

  it("сообщение о местоположении содержит ссылку на карту и точность", () => {
    const text = locationMessage("Арман", at, 51.128207, 71.43042, 23.4);
    expect(text).toContain(mapUrl(51.128207, 71.43042));
    expect(text).toContain("±23 м");
  });
});

describe("уровни тревоги", () => {
  const at = new Date("2026-12-01T07:30:00Z");

  it("обычное открытие помечено как тихое", () => {
    expect(scanMessage("Арман", at, "public")).toContain("тихое уведомление");
  });

  it("звонок главному контакту — срочно, с именем контакта", () => {
    const text = callMessage("Арман", at, "contact", "<Айгерим>");
    expect(text).toContain("Срочно");
    expect(text).toContain("главному контакту");
    expect(text).toContain("&lt;Айгерим&gt;");
  });

  it("вызов 103 и 112 называет номер", () => {
    expect(callMessage("Арман", at, "103", null)).toContain("вызывает 103");
    expect(callMessage("Арман", at, "112", null)).toContain("вызывает 112");
  });
});

describe("sendMessage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  async function sentPayload(options?: { silent?: boolean }) {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendMessage(1, "текст", options)).toBe(true);
    return JSON.parse(fetchMock.mock.calls[0][1].body as string) as Record<string, unknown>;
  }

  it("тихое сообщение отправляется без звука", async () => {
    expect((await sentPayload({ silent: true })).disable_notification).toBe(true);
  });

  it("429: возвращает срок ожидания, а без него — обычный сбой", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const reply = (parameters?: unknown) => vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: false, error_code: 429, description: "Too Many Requests", parameters }), { status: 429 }),
    ));
    reply({ retry_after: 35 });
    expect(await sendMessageResult(1, "текст")).toEqual({ retryAfter: 35 });
    expect(await sendMessage(1, "текст")).toBe(false);
    reply({ retry_after: 10 ** 9 });
    expect(await sendMessageResult(1, "текст")).toEqual({ retryAfter: 86_400 });
    for (const broken of [undefined, {}, { retry_after: "скоро" }, { retry_after: -5 }]) {
      reply(broken);
      expect(await sendMessageResult(1, "текст")).toBe("failed");
    }
  });

  it("срочное сообщение — со звуком", async () => {
    expect((await sentPayload()).disable_notification).toBeUndefined();
  });
});
