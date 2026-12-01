import { describe, expect, it } from "vitest";
import { COMMUNICATOR_ITEMS, normalizeCommunicator } from "@/lib/communicator";
import { en } from "@/lib/i18n/dictionaries/en";
import { kk } from "@/lib/i18n/dictionaries/kk";
import { ru } from "@/lib/i18n/dictionaries/ru";
import { parseCardForm } from "@/lib/validation/card";

describe("коммуникатор", () => {
  it("только известные картинки, без повторов, в каноническом порядке", () => {
    expect(normalizeCommunicator(["no", "pain", "x", "pain", 5])).toEqual(["pain", "no"]);
    expect(normalizeCommunicator(null)).toEqual([]);
  });

  it("у каждой картинки есть подпись на трёх языках", () => {
    for (const dict of [ru, kk, en]) {
      for (const item of COMMUNICATOR_ITEMS) expect(dict.communicator.items[item]).toBeTruthy();
    }
  });

  function form(...items: string[]) {
    const fd = new FormData();
    fd.set("personName", "Арман");
    fd.set("summary", "Не говорит");
    fd.set("contacts", JSON.stringify([{ name: "Айгерим", relation: "мама", phone: "+7 700 000 00 01" }]));
    fd.set("medicAccess", "break_glass");
    fd.set("consent", "on");
    for (const item of items) fd.append("communicator", item);
    return fd;
  }

  it("форма: по умолчанию выключен, выбранные сохраняются, чужое значение — ошибка", () => {
    const off = parseCardForm(form());
    expect(off.success && off.data.communicator).toEqual([]);
    const on = parseCardForm(form("help", "drink"));
    expect(on.success && on.data.communicator).toEqual(["drink", "help"]);
    expect(parseCardForm(form("pizza")).success).toBe(false);
  });
});
