import { describe, expect, it } from "vitest";
import { formatPastedPhone, formatPhoneInput, normalizePhoneForSave, validatePhone } from "@/lib/phone";
import { parseCardForm } from "@/lib/validation/card";

describe("форматирование и валидация телефона", () => {
  it("пошагово форматирует казахстанский номер +7 без висящих скобок (удобный Backspace)", () => {
    expect(formatPhoneInput("+7")).toBe("+7");
    expect(formatPhoneInput("+77")).toBe("+7 (7");
    expect(formatPhoneInput("+7777")).toBe("+7 (777");
    expect(formatPhoneInput("+77771")).toBe("+7 (777) 1");
    expect(formatPhoneInput("+7777123")).toBe("+7 (777) 123");
    expect(formatPhoneInput("+77771234")).toBe("+7 (777) 123-4");
    expect(formatPhoneInput("+7777123456")).toBe("+7 (777) 123-45-6");
    expect(formatPhoneInput("+77771234567")).toBe("+7 (777) 123-45-67");
  });

  it("переводит местный ввод через 8... в +7 (...) и срезает дубль 8 после автоподстановки +7", () => {
    expect(formatPhoneInput("87071234567")).toBe("+7 (707) 123-45-67");
    expect(formatPhoneInput("+787071234567")).toBe("+7 (707) 123-45-67");
  });

  it("не превращает номер с лишним кодом страны в чужой", () => {
    // Поле подставило «+7», а человек набрал номер вместе с кодом страны.
    const typed = formatPhoneInput("+777000000001");
    expect(typed).toBe("+7 (770) 000-00-001");
    expect(formatPhoneInput(typed)).toBe(typed);
    expect(validatePhone(typed)).toBe("В номере +7 должно быть 11 цифр");
    expect(formatPastedPhone("8 701 555-44-33 доб. 12")).toBe("+7 (701) 555-44-3312");
    // Клавиатура подставила номер целиком после «+7».
    expect(formatPhoneInput("+7+7 700 000 00 01")).toBe("+7 (700) 000-00-01");
    expect(formatPhoneInput("+7+")).toBe("+");
    expect(formatPhoneInput("+7+998901234567")).toBe("+998 901 234 567");
  });

  it("при вставке (onPaste) понимает 10 цифр без +7/8, например 7777777217", () => {
    expect(formatPastedPhone("7777777217")).toBe("+7 (777) 777-72-17");
    expect(formatPastedPhone("8 (701) 555 44 33")).toBe("+7 (701) 555-44-33");
    expect(formatPastedPhone("+7 701 555-44-33")).toBe("+7 (701) 555-44-33");
  });

  it("поддерживает международные номера других стран", () => {
    expect(formatPhoneInput("+998901234567")).toBe("+998 901 234 567");
    expect(validatePhone("+998 901 234 567")).toBeNull();
  });

  it("отклоняет неполный номер (например, 10 цифр вместо 11) с понятной подсказкой", () => {
    const err = validatePhone("+7 (777) 777-21-7");
    expect(err).toContain("допишите ещё 1 цифру");
    expect(validatePhone("+7 (777) 777-72-17")).toBeNull();
  });

  it("нормализует номер к +7 (XXX) XXX-XX-XX при сохранении формы карточки", () => {
    expect(normalizePhoneForSave("87000000001")).toBe("+7 (700) 000-00-01");

    const fd = new FormData();
    fd.set("personName", "Арман");
    fd.set("summary", "Аутизм");
    fd.set("contacts", JSON.stringify([{ name: "Мама", relation: "мама", phone: "87777777217" }]));
    fd.set("medicAccess", "break_glass");
    fd.set("consent", "on");

    const ok = parseCardForm(fd);
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.contacts[0].phone).toBe("+7 (777) 777-72-17");
    }

    // Неполный номер отклоняется и на сервере
    fd.set("contacts", JSON.stringify([{ name: "Мама", relation: "мама", phone: "7777777217" }]));
    const bad = parseCardForm(fd);
    expect(bad.success).toBe(false);
  });
});
