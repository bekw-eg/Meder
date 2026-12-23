import { describe, expect, it } from "vitest";
import { cardUrl, qrPng, qrSvg } from "@/lib/qr";

describe("QR", () => {
  it("строит ссылку на карточку", () => {
    expect(cardUrl("abcdEFGH2345jkmn", "https://meder.example")).toBe("https://meder.example/c/abcdEFGH2345jkmn");
  });

  it("не строит ссылку из некорректного кода", () => {
    expect(() => cardUrl("../admin", "https://meder.example")).toThrow();
  });

  it("генерирует SVG", async () => {
    const svg = await qrSvg("https://meder.example/c/abcdEFGH2345jkmn");
    expect(svg.startsWith("<svg")).toBe(true);
    // Первый тёмный модуль — после белого поля в 4 модуля.
    expect(svg).toContain('d="M4 4.5h7');
  });

  it("генерирует PNG", async () => {
    const png = await qrPng("https://meder.example/c/abcdEFGH2345jkmn", 256);
    // Сигнатура PNG
    expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });
});
