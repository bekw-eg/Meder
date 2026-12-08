import { describe, expect, it } from "vitest";
import { firstName, parseStickerLang, parseStickerOptions } from "@/lib/sticker";

const contacts = [
  { name: "Ерлан", phone: "+7 700 000 00 02", priority: 2 },
  { name: "Айгерим", phone: "+7 700 000 00 01", priority: 1 },
];

describe("наклейка без интернета", () => {
  it("по умолчанию печатает главный номер (на случай без интернета), но не имя", () => {
    expect(parseStickerOptions({}, "Арман Сейтов", contacts)).toEqual({
      name: null,
      phone: "+7 700 000 00 01",
      phoneIndex: 0,
    });
    expect(parseStickerOptions({}, "Арман", [])).toEqual({ name: null, phone: null, phoneIndex: null });
  });

  it("пустой phone — владелец выбрал «Не печатать»", () => {
    expect(parseStickerOptions({ phone: "" }, "Арман", contacts).phone).toBeNull();
  });

  it("имя — только первое слово", () => {
    expect(firstName("  Арман  Сейтов ")).toBe("Арман");
    expect(parseStickerOptions({ name: "1" }, "Арман Сейтов", contacts).name).toBe("Арман");
  });

  it("номер берётся по порядку приоритета", () => {
    const opts = parseStickerOptions({ phone: "0" }, "Арман", contacts);
    expect(opts).toMatchObject({ phone: "+7 700 000 00 01", phoneIndex: 0 });
    expect(parseStickerOptions({ phone: "1" }, "Арман", contacts).phone).toBe("+7 700 000 00 02");
  });

  it("мусор в адресе игнорируется", () => {
    for (const phone of ["", "5", "-1", "1.5", "abc", ["x", "0"]]) {
      expect(parseStickerOptions({ phone }, "Арман", contacts).phone).toBeNull();
    }
    expect(parseStickerOptions({ name: "yes" }, "Арман", contacts).name).toBeNull();
  });

  it("язык наклейки: по умолчанию двуязычный, мусор сбрасывается", () => {
    expect(parseStickerLang({})).toBe("bilingual");
    expect(parseStickerLang({ lang: "ru" })).toBe("ru");
    expect(parseStickerLang({ lang: "kk" })).toBe("kk");
    expect(parseStickerLang({ lang: "bilingual" })).toBe("bilingual");
    expect(parseStickerLang({ lang: "de" })).toBe("bilingual");
  });
});
