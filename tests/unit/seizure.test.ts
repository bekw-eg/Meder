import { describe, expect, it } from "vitest";
import { formatDuration, isOverdue, parseSeizureMinutes } from "@/lib/seizure";
import { seizureMessage } from "@/lib/telegram/messages";
import { parseCardForm } from "@/lib/validation/card";

describe("таймер приступа", () => {
  it("порог из формы: пусто — выключен, только значения из списка", () => {
    expect(parseSeizureMinutes("")).toBeNull();
    expect(parseSeizureMinutes("5")).toBe(5);
    expect(parseSeizureMinutes("1")).toBeUndefined();
    expect(parseSeizureMinutes("6")).toBeUndefined();
    expect(parseSeizureMinutes("10")).toBeUndefined();
    expect(parseSeizureMinutes("abc")).toBeUndefined();
  });

  it("время показывается как м:сс, порог — включительно", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(75.9)).toBe("1:15");
    expect(formatDuration(-3)).toBe("0:00");
    expect(isOverdue(4 * 60_000 + 59_999, 5)).toBe(false);
    expect(isOverdue(5 * 60_000, 5)).toBe(true);
  });

  it("сообщения: начало и превышение срочные, конец с длительностью, имя экранируется", () => {
    const at = new Date("2026-12-01T07:30:00Z");
    expect(seizureMessage("<Арман>", at, "start", { minutes: 5 })).toContain("&lt;Арман&gt;");
    expect(seizureMessage("Арман", at, "start", { minutes: 5 })).toContain("Срочно");
    expect(seizureMessage("Арман", at, "overdue", { minutes: 5 })).toContain("дольше 5 мин");
    expect(seizureMessage("Арман", at, "end", { minutes: 5, durationS: 130 })).toContain("длился 2:10");
  });
});

describe("форма: порог таймера", () => {
  function form(seizureTimer?: string) {
    const fd = new FormData();
    fd.set("personName", "Арман");
    fd.set("summary", "Не говорит");
    fd.set("contacts", JSON.stringify([{ name: "Айгерим", relation: "мама", phone: "+7 700 000 00 01" }]));
    fd.set("medicAccess", "break_glass");
    fd.set("consent", "on");
    if (seizureTimer !== undefined) fd.set("seizureTimer", seizureTimer);
    return fd;
  }

  it("по умолчанию выключен, значение из списка сохраняется, чужое — ошибка", () => {
    const off = parseCardForm(form());
    expect(off.success && off.data.seizureTimer).toBeNull();
    const on = parseCardForm(form("4"));
    expect(on.success && on.data.seizureTimer).toBe(4);
    // Порог дольше 5 минут больше не принимается: при приступе > 5 мин звонят 103.
    expect(parseCardForm(form("7")).success).toBe(false);
    const bad = parseCardForm(form("60"));
    expect(bad.success).toBe(false);
    if (!bad.success) expect(bad.errors.seizureTimer).toBeDefined();
  });
});
