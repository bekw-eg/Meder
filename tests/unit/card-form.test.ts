import { describe, expect, it } from "vitest";
import { parseCardForm, sanitizeWeightInput } from "@/lib/validation/card";

function form(overrides: Record<string, string> = {}) {
  const fd = new FormData();
  const values: Record<string, string> = {
    personName: "Арман",
    birthYear: "2017",
    summary: "У меня аутизм",
    doList: "Говорите спокойно\n\n  Отведите в тихое место  \n",
    dontList: "Не кричите",
    flags: JSON.stringify([{ type: "autism", note: "", visible_level: "public" }]),
    contacts: JSON.stringify([{ name: "Айгерим", relation: "мама", phone: "+7 700 000 00 01" }]),
    pin: "",
    medicAccess: "break_glass",
    consent: "on",
    ...overrides,
  };
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

describe("валидация формы карточки", () => {
  it("принимает корректную форму и чистит списки", () => {
    const res = parseCardForm(form());
    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.data.doList).toEqual(["Говорите спокойно", "Отведите в тихое место"]);
    expect(res.data.birthYear).toBe(2017);
    expect(res.data.showBirthYear).toBe(false);
    expect(res.data.pin).toBe("");
    expect(res.data.medicAccess).toBe("break_glass");
  });

  it("принимает только известный режим доступа медика", () => {
    expect(parseCardForm(form({ medicAccess: "pin", pin: "246813" })).success).toBe(true);
    const res = parseCardForm(form({ medicAccess: "open_to_all" }));
    expect(res.success).toBe(false);
    if (res.success) return;
    expect(res.errors.medicAccess).toBeDefined();
    const missing = form();
    missing.delete("medicAccess");
    expect(parseCardForm(missing).success).toBe(false);
  });

  it("требует согласие владельца", () => {
    const fd = form();
    fd.delete("consent");
    const res = parseCardForm(fd);
    expect(res.success).toBe(false);
    if (res.success) return;
    expect(res.errors.consent).toBeDefined();
  });

  it("требует хотя бы один контакт", () => {
    const res = parseCardForm(form({ contacts: "[]" }));
    expect(res.success).toBe(false);
    if (res.success) return;
    expect(res.errors.contacts).toBeDefined();
  });

  it("проверяет телефон и показывает путь к полю", () => {
    const res = parseCardForm(
      form({ contacts: JSON.stringify([{ name: "Мама", relation: "", phone: "позвоните" }]) }),
    );
    expect(res.success).toBe(false);
    if (res.success) return;
    expect(res.errors["contacts.0.phone"]).toBeDefined();
  });

  it("новый ПИН — только 6–8 цифр", () => {
    expect(parseCardForm(form({ pin: "12" })).success).toBe(false);
    expect(parseCardForm(form({ pin: "abcdef" })).success).toBe(false);
    expect(parseCardForm(form({ pin: "2468" })).success).toBe(false);
    expect(parseCardForm(form({ pin: "246813" })).success).toBe(true);
    expect(parseCardForm(form({ pin: "123456789" })).success).toBe(false);
  });

  it("не принимает год из будущего и неизвестный тип метки", () => {
    expect(parseCardForm(form({ birthYear: "2999" })).success).toBe(false);
    expect(
      parseCardForm(form({ flags: JSON.stringify([{ type: "x", note: "", visible_level: "public" }]) })).success,
    ).toBe(false);
  });

  it("не падает на испорченном JSON", () => {
    expect(parseCardForm(form({ contacts: "{oops" })).success).toBe(false);
  });

  it("ограничивает число пунктов", () => {
    const many = Array.from({ length: 11 }, (_, i) => `Пункт ${i}`).join("\n");
    expect(parseCardForm(form({ doList: many })).success).toBe(false);
  });

  it("требует «Главное» или «Что делать»", () => {
    const res = parseCardForm(form({ summary: "", doList: "" }));
    expect(res.success).toBe(false);
  });

  it("принимает полную дату рождения и выводит из неё год", () => {
    const res = parseCardForm(form({ birthDate: "2017-05-14", birthYear: "" }));
    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.data.birthDate).toBe("2017-05-14");
    expect(res.data.birthYear).toBe(2017);
  });

  it("отклоняет несуществующую и будущую дату рождения", () => {
    expect(parseCardForm(form({ birthDate: "2017-02-30", birthYear: "" })).success).toBe(false);
    expect(parseCardForm(form({ birthDate: "2099-01-01", birthYear: "" })).success).toBe(false);
    expect(parseCardForm(form({ birthDate: "1899-12-31", birthYear: "" })).success).toBe(false);
  });

  it("разбирает флаги показа и удаления фото", () => {
    const res = parseCardForm(form({ showPhoto: "on", removePhoto: "1" }));
    expect(res.success).toBe(true);
    if (!res.success) return;
    expect(res.data.showPhoto).toBe(true);
    expect(res.data.removePhoto).toBe(true);
  });

  it("валидирует вес (с точкой или запятой) и клинические лекарства", () => {
    const ok = parseCardForm(
      form({
        weightKg: "28,5",
        medications: "Леветирацетам 250 мг",
        rescueMeds: "Буколам 5 мг в рюкзаке",
      }),
    );
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.weightKg).toBe(28.5);
      expect(ok.data.medications).toBe("Леветирацетам 250 мг");
      expect(ok.data.rescueMeds).toBe("Буколам 5 мг в рюкзаке");
    }

    expect(parseCardForm(form({ weightKg: "0" })).success).toBe(false);
    expect(parseCardForm(form({ weightKg: "300" })).success).toBe(false);
    expect(parseCardForm(form({ weightKg: "много" })).success).toBe(false);

    expect(sanitizeWeightInput("67выфпювыжэпю")).toBe("67");
    expect(sanitizeWeightInput("abc")).toBe("");
    expect(sanitizeWeightInput("28,59")).toBe("28.5");
    expect(sanitizeWeightInput("1234")).toBe("123");
  });
});
