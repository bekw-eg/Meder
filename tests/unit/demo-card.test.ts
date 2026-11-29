import { describe, expect, it } from "vitest";
import { DEMO_MEDIC_PIN, getDemoCard } from "@/lib/demo-card";
import { LOCALES } from "@/lib/i18n";

describe("демо-карточка", () => {
  it("использует тестовый ПИН 1234", () => {
    expect(DEMO_MEDIC_PIN).toBe("1234");
  });

  it("разделяет публичные данные и данные для медика на всех языках", () => {
    for (const locale of LOCALES) {
      const { publicView, medicView } = getDemoCard(locale);

      expect(publicView.birthYear).toBeNull();
      expect(publicView.contacts).toHaveLength(1);
      expect(publicView.doList.length).toBeGreaterThanOrEqual(2);
      expect(publicView.dontList.length).toBeGreaterThanOrEqual(2);
      expect(publicView.flags).toHaveLength(1);

      expect(medicView.birthYear).toBe(2017);
      expect(medicView.contacts.length).toBeGreaterThan(publicView.contacts.length);
      expect(medicView.flags.length).toBeGreaterThan(publicView.flags.length);
    }
  });
});
