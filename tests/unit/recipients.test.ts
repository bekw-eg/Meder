import { describe, expect, it } from "vitest";
import { recipientLinkedMessage } from "@/lib/telegram/messages";
import { normalizeLabel, uniqueChats } from "@/lib/telegram/recipients";

describe("получатели уведомлений", () => {
  it("имя получателя: пробелы схлопываются, длина 1–40", () => {
    expect(normalizeLabel("  Бабушка   Роза ")).toBe("Бабушка Роза");
    expect(normalizeLabel("   ")).toBeNull();
    expect(normalizeLabel("а".repeat(41))).toBeNull();
    expect(normalizeLabel(null)).toBeNull();
  });

  it("чат владельца и получателей не дублируется, пустые отбрасываются", () => {
    expect(uniqueChats([10, null, 20, 10, undefined, 30])).toEqual([10, 20, 30]);
    expect(uniqueChats([null])).toEqual([]);
  });

  it("имя в ответе бота экранируется", () => {
    expect(recipientLinkedMessage("<b>Папа</b>")).toContain("«&lt;b&gt;Папа&lt;/b&gt;»");
  });
});
