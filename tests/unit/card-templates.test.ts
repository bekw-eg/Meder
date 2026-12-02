import { describe, expect, it } from "vitest";
import { CARD_TEMPLATES } from "@/lib/card-templates";
import { parseCardForm } from "@/lib/validation/card";

describe("шаблоны карточек для родителей", () => {
  it("каждый шаблон проходит серверную валидацию формы", () => {
    expect(CARD_TEMPLATES.length).toBeGreaterThanOrEqual(4);

    for (const tpl of CARD_TEMPLATES) {
      const fd = new FormData();
      fd.set("personName", "Тест");
      fd.set("summary", tpl.summary);
      fd.set("doList", tpl.doList);
      fd.set("dontList", tpl.dontList);
      fd.set("flags", JSON.stringify(tpl.flags));
      fd.set("contacts", JSON.stringify([{ name: "Мама", relation: "мама", phone: "+7 700 000 00 01" }]));
      fd.set("medicAccess", "break_glass");
      fd.set("seizureTimer", tpl.seizureTimer === null ? "" : String(tpl.seizureTimer));
      for (const item of tpl.communicator) fd.append("communicator", item);
      fd.set("consent", "on");

      const res = parseCardForm(fd);
      expect(res.success, tpl.id).toBe(true);
    }
  });
});
