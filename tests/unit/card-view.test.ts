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

  it("публичный уровень: скрывает год рождения и фото, если владелец их не открыл", () => {
    const view = buildCardView(card, flags, contacts, "public");
    expect(view.birthYear).toBeNull();
    expect(view.birthDate).toBeNull();
    expect(view.photoUrl).toBeNull();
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

  it("медик видит все метки, все контакты по приоритету и год рождения", () => {
    const view = buildCardView(card, flags, contacts, "medic");
    expect(view.flags.map((f) => f.type)).toEqual(["autism", "epilepsy"]);
    expect(view.contacts.map((c) => c.name)).toEqual(["Мама", "Папа"]);
    expect(view.birthYear).toBe(2017);
    expect(view.birthDate).toBe("2017-05-14");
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
