import { describe, expect, it } from "vitest";
import { smsHref, whatsappHref } from "@/lib/quick-message";

const TEXT = "Я рядом с Арман & ко? Перезвоните";

describe("ссылки «написать»", () => {
  it("SMS: номер без пробелов и закодированный текст", () => {
    const href = smsHref("+7 700 000-00-01", TEXT);
    expect(href.startsWith("sms:+77000000001?&body=")).toBe(true);
    expect(decodeURIComponent(href.split("body=")[1])).toBe(TEXT);
  });

  it("WhatsApp: международный номер без плюса", () => {
    const href = whatsappHref("+7 (700) 000 00 01", TEXT);
    expect(href).toBe(`https://wa.me/77000000001?text=${encodeURIComponent(TEXT)}`);
  });

  it("WhatsApp: местный 8XXXXXXXXXX превращается в 7XXXXXXXXXX", () => {
    expect(whatsappHref("8 700 000 00 01", "x")).toBe("https://wa.me/77000000001?text=x");
  });

  it("WhatsApp: короткий номер без кода страны — кнопки нет", () => {
    expect(whatsappHref("700 00 01", "x")).toBeNull();
    expect(whatsappHref("103", "x")).toBeNull();
  });
});
