import { describe, expect, it } from "vitest";
import { getCardTemplates } from "@/lib/card-templates";
import { LOCALES } from "@/lib/i18n";
import { parseCardForm } from "@/lib/validation/card";

describe("шаблоны карточек для родителей", () => {
  it.each(LOCALES)("шаблоны %s проходят серверную валидацию формы", (locale) => {
    const templates = getCardTemplates(locale);
    expect(templates.length).toBeGreaterThanOrEqual(4);

    for (const tpl of templates) {
      const fd = new FormData();
      fd.set("personName", "Тест");
      fd.set("summary", tpl.summary);
      fd.set("doList", tpl.doList);
      fd.set("dontList", tpl.dontList);
      fd.set("flags", JSON.stringify(tpl.flags));
      fd.set("rescueMeds", tpl.rescueMeds);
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
