import { describe, expect, it } from "vitest";
import { carrierName, findCarrier, mainActive } from "@/lib/carriers";
import { ownerTranslator } from "@/lib/i18n/owner-text";

const carriers = [
  { kind: "extra", id: "bag", enabled: true },
  { kind: "main", id: "primary", enabled: true },
  { kind: "bracelet", id: "band", enabled: false },
];

describe("Meder ID", () => {
  it("выбирает основной код только при отсутствии параметра носителя", () => {
    expect(findCarrier(carriers, undefined)?.id).toBe("primary");
    expect(findCarrier(carriers, "bag")?.id).toBe("bag");
    for (const requested of ["", "unknown", ["bag", "band"]]) {
      expect(findCarrier(carriers, requested)).toBeUndefined();
    }
  });

  it("учитывает оба выключателя и не заменяет основную наклейку произвольной вещью", () => {
    expect(mainActive({ is_active: true, card_carriers: carriers })).toBe(true);
    expect(mainActive({ is_active: false, card_carriers: carriers })).toBe(false);
    expect(mainActive({ is_active: true, card_carriers: [carriers[0]] })).toBe(false);
    expect(mainActive({ is_active: true, card_carriers: [{ ...carriers[1], enabled: false }] })).toBe(false);
  });

  it("переводит стандартные названия и сохраняет точную подпись родителя", () => {
    expect(carrierName("main", null, ownerTranslator("en"))).toBe("Main sticker");
    expect(carrierName("bracelet", null, ownerTranslator("kk"))).toBe("Білезік");
    expect(carrierName("extra", "Куртка", ownerTranslator("en"))).toBe("Куртка");
  });
});
