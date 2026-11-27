import { describe, expect, it } from "vitest";
import {
  generateLinkCode,
  generatePublicCode,
  isValidPublicCode,
  PUBLIC_CODE_LENGTH,
  randomCode,
} from "@/lib/codes";

describe("генерация кодов", () => {
  it("код карточки достаточно длинный и URL-safe", () => {
    const code = generatePublicCode();
    expect(code).toHaveLength(PUBLIC_CODE_LENGTH);
    expect(code.length).toBeGreaterThanOrEqual(12);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(isValidPublicCode(code)).toBe(true);
  });

  it("не использует похожие символы 0, O, 1, l, I", () => {
    const sample = Array.from({ length: 200 }, generatePublicCode).join("");
    expect(sample).not.toMatch(/[0O1lI]/);
  });

  it("коды не повторяются", () => {
    const codes = new Set(Array.from({ length: 5000 }, generatePublicCode));
    expect(codes.size).toBe(5000);
  });

  it("код привязки Telegram подходит для /start (до 64 символов, [A-Za-z0-9_-])", () => {
    const code = generateLinkCode();
    expect(code.length).toBeGreaterThanOrEqual(16);
    expect(code.length).toBeLessThanOrEqual(64);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("распределение символов примерно равномерное", () => {
    const counts = new Map<string, number>();
    const text = randomCode(56_000);
    for (const ch of text) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    expect(counts.size).toBe(56);
    for (const n of counts.values()) {
      expect(n).toBeGreaterThan(700);
      expect(n).toBeLessThan(1300);
    }
  });

  it("проверка формата отсекает мусор", () => {
    expect(isValidPublicCode("short")).toBe(false);
    expect(isValidPublicCode("has spaces in it!")).toBe(false);
    expect(isValidPublicCode("../../etc/passwd")).toBe(false);
    expect(isValidPublicCode(undefined)).toBe(false);
    expect(isValidPublicCode("demo-arman-7Kq2xP9m")).toBe(true);
  });
});
