import { describe, expect, it } from "vitest";
import { en } from "@/lib/i18n/dictionaries/en";
import { kk } from "@/lib/i18n/dictionaries/kk";
import { ru } from "@/lib/i18n/dictionaries/ru";
import { ageLine, birthLine } from "@/lib/i18n/format";
import { fmt, isLocale, LOCALES, pickLocale } from "@/lib/i18n";

describe("выбор языка", () => {
  it("cookie важнее языка браузера", () => {
    expect(pickLocale("kk", "en-US,en;q=0.9")).toBe("kk");
  });

  it("без cookie берёт язык браузера с учётом q", () => {
    expect(pickLocale(undefined, "en-US,en;q=0.9,ru;q=0.8")).toBe("en");
    expect(pickLocale(undefined, "de;q=0.9,kk-KZ;q=0.8,ru;q=0.5")).toBe("kk");
    expect(pickLocale(undefined, "fr;q=1, ru;q=0.2")).toBe("ru");
  });

  it("неизвестные языки и мусор дают русский", () => {
    expect(pickLocale(undefined, "de,fr;q=0.8")).toBe("ru");
    expect(pickLocale("xx", "")).toBe("ru");
    expect(pickLocale(null, null)).toBe("ru");
    expect(pickLocale(undefined, ";;;,q=abc")).toBe("ru");
  });

  it("не принимает подделанное значение cookie", () => {
    expect(pickLocale("<script>", "en")).toBe("en");
    expect(isLocale("ru")).toBe(true);
    expect(isLocale("ru ")).toBe(false);
  });
});

describe("подстановки", () => {
  it("заменяет известные поля и оставляет неизвестные", () => {
    expect(fmt("Привет, {name}! {x}", { name: "Арман" })).toBe("Привет, Арман! {x}");
    expect(fmt("{n} из {n}", { n: 3 })).toBe("3 из 3");
  });
});

describe("возраст в карточке", () => {
  it("склоняет «года / лет» по-русски", () => {
    expect(ageLine(ru.card, 2017, 2026)).toBe("2017 г. р. (около 9 лет)");
    expect(ageLine(ru.card, 2005, 2026)).toBe("2005 г. р. (около 21 года)");
    expect(ageLine(ru.card, 2015, 2026)).toBe("2015 г. р. (около 11 лет)");
  });

  it("работает на других языках и без года", () => {
    expect(ageLine(en.card, 2017, 2026)).toBe("Born 2017 (about 9 years old)");
    expect(ageLine(kk.card, 2017, 2026)).toBe("2017 жылы туған (шамамен 9 жаста)");
    expect(ageLine(ru.card, null)).toBeNull();
  });

  it("не показывает нелепый возраст", () => {
    expect(ageLine(ru.card, 2999, 2026)).toBe("2999 г. р.");
    expect(ageLine(ru.card, 1800, 2026)).toBe("1800 г. р.");
  });

  it("форматирует полную дату рождения и точный возраст на всех языках", () => {
    const nowBeforeBirthday = new Date(2026, 4, 1); // 1 мая 2026
    const nowAfterBirthday = new Date(2026, 5, 1); // 1 июня 2026
    expect(birthLine("ru", ru.card, 2017, "2017-05-14", nowBeforeBirthday)).toBe("14.05.2017 (8 лет)");
    expect(birthLine("ru", ru.card, 2017, "2017-05-14", nowAfterBirthday)).toBe("14.05.2017 (9 лет)");
    expect(birthLine("ru", ru.card, 2005, "2005-01-10", nowAfterBirthday)).toBe("10.01.2005 (21 год)");
    expect(birthLine("ru", ru.card, 2022, "2022-01-10", nowAfterBirthday)).toBe("10.01.2022 (4 года)");
    expect(birthLine("kk", kk.card, 2017, "2017-05-14", nowAfterBirthday)).toBe("14.05.2017 (9 жас)");
    expect(birthLine("en", en.card, 2017, "2017-05-14", nowAfterBirthday)).toBe("May 14, 2017 (9 years old)");
    expect(birthLine("ru", ru.card, 2017, null, nowAfterBirthday)).toBe("2017 г. р. (около 9 лет)");
  });
});

/** Все строки словаря с путями: "landing.steps.0.title" -> текст. */
function flatten(value: unknown, path = ""): Record<string, string> {
  if (typeof value === "string") return { [path]: value };
  if (Array.isArray(value)) {
    return Object.assign({}, ...value.map((item, i) => flatten(item, path ? `${path}.${i}` : String(i))));
  }
  if (value && typeof value === "object") {
    return Object.assign(
      {},
      ...Object.entries(value).map(([k, v]) => flatten(v, path ? `${path}.${k}` : k)),
    );
  }
  return {};
}

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("словари ru / kk / en", () => {
  const flat = { ru: flatten(ru), kk: flatten(kk), en: flatten(en) };

  it("поддерживаются все языки", () => {
    expect([...LOCALES]).toEqual(["ru", "kk", "en"]);
  });

  it("набор ключей одинаковый во всех языках", () => {
    const keys = Object.keys(flat.ru).sort();
    expect(Object.keys(flat.kk).sort()).toEqual(keys);
    expect(Object.keys(flat.en).sort()).toEqual(keys);
  });

  it("нет пустых строк", () => {
    for (const [lang, dict] of Object.entries(flat)) {
      for (const [key, text] of Object.entries(dict)) {
        expect(text.trim().length, `${lang}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("плейсхолдеры {поля} совпадают с русским", () => {
    for (const lang of ["kk", "en"] as const) {
      for (const [key, text] of Object.entries(flat[lang])) {
        expect(placeholders(text), `${lang}:${key}`).toEqual(placeholders(flat.ru[key]));
      }
    }
  });

  it("переводы действительно отличаются от русского", () => {
    // Защита от забытого копирования русского текста в чужой словарь.
    const same = Object.keys(flat.ru).filter((k) => flat.en[k] === flat.ru[k] || flat.kk[k] === flat.ru[k]);
    // Слова, которые в казахском пишутся так же, как в русском (заимствования).
    const SAME_WORD = new Set(["flags.pacemaker"]);
    // Короткие технические строки («ДЦП», «{year}» и т. п.) тоже могут совпадать.
    expect(same.filter((k) => flat.ru[k].length > 12 && !SAME_WORD.has(k))).toEqual([]);
  });
});
