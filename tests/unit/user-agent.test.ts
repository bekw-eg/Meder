import { describe, expect, it } from "vitest";
import { isLikelyBot, shortUserAgent } from "@/lib/user-agent";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

describe("User-Agent", () => {
  it("сокращает до устройства и браузера", () => {
    expect(shortUserAgent(IPHONE)).toBe("iPhone · Safari");
    expect(shortUserAgent(ANDROID)).toBe("Android · Chrome");
    expect(shortUserAgent(null)).toBeNull();
  });

  it("распознаёт ботов превью ссылок", () => {
    expect(isLikelyBot("TelegramBot (like TwitterBot)")).toBe(true);
    expect(isLikelyBot("WhatsApp/2.23.20.0")).toBe(true);
    expect(isLikelyBot("facebookexternalhit/1.1")).toBe(true);
    expect(isLikelyBot(null)).toBe(true);
    expect(isLikelyBot(IPHONE)).toBe(false);
    expect(isLikelyBot(ANDROID)).toBe(false);
  });
});
