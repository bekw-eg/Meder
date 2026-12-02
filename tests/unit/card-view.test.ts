import { describe, expect, it } from "vitest";
import {
  buildCardView,
  parsePublicFields,
  telHref,
  type CardRecord,
  type ContactRecord,
  type FlagRecord,
} from "@/lib/card-view";

const card: CardRecord = {
  id: "card-1",
  person_name: "Арман",
  birth_year: 2017,
  birth_date: "2017-05-14",
  photo_url: "https://example.com/p.jpg",
  summary: "У меня аутизм",
  do_list: ["Говорите спокойно"],
  dont_list: ["Не кричите"],
  public_fields: { birth_year: false, photo: false },
  weight_kg: 28,
  medications: "Леветирацетам 250 мг",
  rescue_meds: "Буколам 5 мг в рюкзаке",
  updated_at: "2026-11-20T10:00:00Z",
};

const flags: FlagRecord[] = [
  { type: "epilepsy", note: "Препарат X", visible_level: "medic", position: 1 },
  { type: "autism", note: "Боится шума", visible_level: "public", position: 0 },
];

const contacts: ContactRecord[] = [
  { name: "Папа", relation: "папа", phone: "+7 700 000 00 02", priority: 1 },
  { name: "Мама", relation: "мама", phone: "+7 700 000 00 01", priority: 0 },
];

describe("фильтрация карточки по уровню доступа", () => {
  it("публичный уровень: только главный контакт и публичные метки", () => {
    const view = buildCardView(card, flags, contacts, "public");
    expect(view.level).toBe("public");
    expect(view.contacts).toEqual([{ name: "Мама", relation: "мама", phone: "+7 700 000 00 01" }]);
    expect(view.flags).toEqual([{ type: "autism", note: "Боится шума" }]);
    expect(JSON.stringify(view)).not.toContain("Препарат X");
    expect(JSON.stringify(view)).not.toContain("Папа");
  });

  it("публичный уровень: скрывает год рождения, фото и клинические поля медика", () => {
    const view = buildCardView(card, flags, contacts, "public");
    expect(view.birthYear).toBeNull();
    expect(view.birthDate).toBeNull();
    expect(view.photoUrl).toBeNull();
    expect(view.weightKg).toBeNull();
    expect(view.medications).toBe("");
    expect(view.rescueMeds).toBe("");
    expect(view.updatedAt).toBeNull();
    expect(JSON.stringify(view)).not.toContain("Леветирацетам");
    expect(JSON.stringify(view)).not.toContain("Буколам");
  });

  it("публичный уровень: показывает поля, открытые в public_fields", () => {
    const view = buildCardView(
      { ...card, public_fields: { birth_year: true, photo: true } },
      flags,
      contacts,
      "public",
    );
    expect(view.birthYear).toBe(2017);
    expect(view.birthDate).toBe("2017-05-14");
    expect(view.photoUrl).toBe("https://example.com/p.jpg");
  });

  it("медик видит все метки, контакты, год рождения, вес, лекарства и дату обновления", () => {
    const view = buildCardView(card, flags, contacts, "medic");
    expect(view.flags.map((f) => f.type)).toEqual(["autism", "epilepsy"]);
    expect(view.contacts.map((c) => c.name)).toEqual(["Мама", "Папа"]);
    expect(view.birthYear).toBe(2017);
    expect(view.birthDate).toBe("2017-05-14");
    expect(view.weightKg).toBe(28);
    expect(view.medications).toBe("Леветирацетам 250 мг");
    expect(view.rescueMeds).toBe("Буколам 5 мг в рюкзаке");
    expect(view.updatedAt).toBe("2026-11-20T10:00:00Z");
  });

  it("никогда не отдаёт служебные поля", () => {
    const view = buildCardView(card, flags, contacts, "medic");
    const keys = Object.keys(view);
    expect(keys).not.toContain("id");
    expect(keys).not.toContain("pin_hash");
    expect(keys).not.toContain("owner_id");
    expect(Object.keys(view.flags[0])).toEqual(["type", "note"]);
  });

  it("неизвестные значения public_fields считаются закрытыми", () => {
    expect(parsePublicFields(null)).toEqual({ birth_year: false, photo: false });
    expect(parsePublicFields({ birth_year: "yes" })).toEqual({ birth_year: false, photo: false });
    expect(parsePublicFields([true])).toEqual({ birth_year: false, photo: false });
  });

  it("карточка без контактов не ломается", () => {
    const view = buildCardView(card, [], [], "public");
    expect(view.contacts).toEqual([]);
    expect(view.flags).toEqual([]);
  });
});

describe("ссылка tel:", () => {
  it("оставляет только цифры и ведущий плюс", () => {
    expect(telHref("+7 (700) 000-00-01")).toBe("tel:+77000000001");
    expect(telHref("8 700 000 00 01")).toBe("tel:87000000001");
  });
});
