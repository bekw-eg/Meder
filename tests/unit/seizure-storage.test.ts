import { describe, expect, it } from "vitest";
import { formatClock, parseSavedSummary } from "@/lib/seizure-storage";

describe("seizure-storage — сводка приступа для врача", () => {
  it("форматирует локальное время HH:MM с ведущими нулями", () => {
    const dt = new Date(2026, 11, 2, 9, 5, 0).getTime();
    expect(formatClock(dt)).toBe("09:05");
  });

  it("разбирает корректную сводку и фильтрует неизвестные заметки", () => {
    const now = 1_700_000_000_000;
    const raw = JSON.stringify({
      startedAt: now - 125_000,
      endedAt: now - 5_000,
      durationS: 120,
      overdue: false,
      notes: ["fall", "unknown_tag", "breathing", 42],
    });

    const parsed = parseSavedSummary(raw, now);
    expect(parsed).toEqual({
      startedAt: now - 125_000,
      endedAt: now - 5_000,
      durationS: 120,
      overdue: false,
      notes: ["fall", "breathing"],
    });
  });

  it("отбрасывает устаревшие (>2 ч), пустые и битые записи", () => {
    const now = 1_700_000_000_000;
    const old = JSON.stringify({
      startedAt: now - 9_000_000,
      endedAt: now - 8_000_000,
      durationS: 100,
      overdue: true,
      notes: [],
    });

    expect(parseSavedSummary(old, now)).toBeNull();
    expect(parseSavedSummary(null, now)).toBeNull();
    expect(parseSavedSummary("{broken", now)).toBeNull();
    expect(parseSavedSummary(JSON.stringify({ startedAt: "bad" }), now)).toBeNull();
  });

  it("ограничивает длительность диапазоном 0..MAX_SEIZURE_SECONDS", () => {
    const now = 1_700_000_000_000;
    const raw = JSON.stringify({
      startedAt: now - 1000,
      endedAt: now,
      durationS: 999_999,
      overdue: true,
      notes: ["repeated"],
    });

    expect(parseSavedSummary(raw, now)?.durationS).toBe(7200);
  });
});
