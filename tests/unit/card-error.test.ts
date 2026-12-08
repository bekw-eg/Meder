import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { CARD_ERROR_TEXTS, cardErrorTexts } from "@/lib/i18n/card-error";
import { isPermanentChatError } from "@/lib/telegram/api";
import { locationMessage } from "@/lib/telegram/messages";

describe("страница ошибки карточки", () => {
  it("тексты есть на всех трёх языках и не пустые", () => {
    const keys = Object.keys(CARD_ERROR_TEXTS.ru).sort();
    for (const texts of Object.values(CARD_ERROR_TEXTS)) {
      expect(Object.keys(texts).sort()).toEqual(keys);
      for (const value of Object.values(texts)) expect(value.trim()).not.toBe("");
    }
  });

  it("язык берётся из lang, неизвестный — русский", () => {
    expect(cardErrorTexts("kk")).toBe(CARD_ERROR_TEXTS.kk);
    expect(cardErrorTexts("en-US")).toBe(CARD_ERROR_TEXTS.en);
    expect(cardErrorTexts("de")).toBe(CARD_ERROR_TEXTS.ru);
    expect(cardErrorTexts(null)).toBe(CARD_ERROR_TEXTS.ru);
  });
});

describe("ответы Telegram", () => {
  it("заблокированный или удалённый чат — навсегда, остальное можно повторить", () => {
    expect(isPermanentChatError(403, "Forbidden: bot was blocked by the user")).toBe(true);
    expect(isPermanentChatError(400, "Bad Request: chat not found")).toBe(true);
    expect(isPermanentChatError(400, "Bad Request: message is too long")).toBe(false);
    expect(isPermanentChatError(429, "Too Many Requests: retry after 5")).toBe(false);
    expect(isPermanentChatError(502, "")).toBe(false);
  });

  it("в сообщении о геопозиции сказано, что координаты не проверены", () => {
    expect(locationMessage("Арман", new Date(), 43.2, 76.9, 15)).toContain("Meder их не проверяет");
  });
});
