import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sendMessage } from "@/lib/telegram/api";
import { BRACELET_TEAM_ICON, lostBraceletScanIcon, telegramIconUrl, type TelegramIcon } from "@/lib/telegram/icons";

describe("картинки к сообщениям о браслете", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("адрес — только публичный https: Telegram скачивает картинку сам", () => {
    expect(telegramIconUrl("bracelet-lost", "https://meder.example/")).toBe("https://meder.example/telegram/bracelet-lost.png");
    expect(telegramIconUrl("bracelet-lost", "http://localhost:3000")).toBeNull();
  });

  it("каждому событию — своя картинка, и файл на месте", () => {
    expect(lostBraceletScanIcon(true)).toBe("bracelet-urgent");
    expect(lostBraceletScanIcon(false)).toBe("bracelet-lost");
    const icons: TelegramIcon[] = [...Object.values(BRACELET_TEAM_ICON), "bracelet-urgent", "team-alert"];
    expect(new Set(Object.values(BRACELET_TEAM_ICON)).size).toBe(4);
    for (const icon of icons) expect(existsSync(`public/telegram/${icon}.png`)).toBe(true);
  });

  it("с картинкой — маленькое превью над текстом, без неё превью выключено", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    const fetchMock = vi.fn().mockImplementation(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const image = "https://meder.example/telegram/bracelet-found.png";

    expect(await sendMessage(1, "<b>Браслет нашёлся</b>", { image })).toBe(true);
    const withImage = JSON.parse(fetchMock.mock.calls[0][1].body as string) as Record<string, unknown>;
    expect(withImage.link_preview_options).toEqual({ url: image, prefer_small_media: true, show_above_text: true });
    expect(withImage.text).toBe(`<a href="${image}">&#8205;</a><b>Браслет нашёлся</b>`);

    expect(await sendMessage(1, "текст")).toBe(true);
    const plain = JSON.parse(fetchMock.mock.calls[1][1].body as string) as Record<string, unknown>;
    expect(plain.link_preview_options).toEqual({ is_disabled: true });
    expect(plain.text).toBe("текст");
  });
});
