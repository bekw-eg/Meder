import { describe, expect, it } from "vitest";
import { hashPin, isValidPin, verifyPin } from "@/lib/pin";

describe("ПИН медика", () => {
  it("принимает только 4–8 цифр", () => {
    expect(isValidPin("1234")).toBe(true);
    expect(isValidPin("12345678")).toBe(true);
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("123456789")).toBe(false);
    expect(isValidPin("12a4")).toBe(false);
    expect(isValidPin("")).toBe(false);
  });

  it("хранит хэш, а не сам ПИН, и солит каждый хэш", async () => {
    const a = await hashPin("2468");
    const b = await hashPin("2468");
    expect(a).not.toContain("2468");
    expect(a.startsWith("scrypt$")).toBe(true);
    expect(a).not.toBe(b);
  });

  it("проверяет верный и неверный ПИН", async () => {
    const hash = await hashPin("2468");
    expect(await verifyPin("2468", hash)).toBe(true);
    expect(await verifyPin("2469", hash)).toBe(false);
    expect(await verifyPin("246", hash)).toBe(false);
    expect(await verifyPin("", hash)).toBe(false);
  });

  it("возвращает false, если ПИН не задан (не раскрывая этого)", async () => {
    expect(await verifyPin("2468", null)).toBe(false);
    expect(await verifyPin("2468", "")).toBe(false);
  });

  it("не падает на испорченном хэше", async () => {
    expect(await verifyPin("2468", "garbage")).toBe(false);
    expect(await verifyPin("2468", "scrypt$1$1$1$$")).toBe(false);
  });

  it("отказывается хэшировать недопустимый ПИН", async () => {
    await expect(hashPin("12")).rejects.toThrow();
  });
});
