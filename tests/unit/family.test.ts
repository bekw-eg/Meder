import { describe, expect, it } from "vitest";
import { eventNames, intervals, permissions, roles, roleTitles, shifts, timeLeft } from "@/lib/family";
import { ownerTranslator } from "@/lib/i18n/owner-text";

describe("Meder Family", () => {
  it("отсчёт не обнуляется через сутки и не уходит в минус", () => {
    expect(timeLeft(168 * 3600_000)).toBe("168:00:00");
    expect(timeLeft(8 * 3600_000 - 1000)).toBe("07:59:59");
    expect(timeLeft(1)).toBe("00:00:01");
    expect(timeLeft(-500)).toBe("00:00:00");
    expect(shifts.every(h => h > 0 && h <= 168)).toBe(true);
    expect(intervals[0]).toBe(0);
  });

  it.each(["kk", "en"] as const)("все роли, права и события переведены на %s", locale => {
    const t = ownerTranslator(locale);
    for (const r of roles) {
      expect(t(roleTitles[r])).not.toBe(roleTitles[r]);
      expect(t(permissions[r])).not.toBe(permissions[r]);
    }
    for (const label of Object.values(eventNames)) expect(t(label)).not.toBe(label);
    expect(t("После принятия доступ откроется на {0} ч.", 24)).toContain("24");
  });
});
