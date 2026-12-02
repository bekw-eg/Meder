import { MAX_SEIZURE_SECONDS } from "@/lib/seizure";

export type SeizureNoteKey = "fall" | "breathing" | "repeated";

export interface SeizureSummary {
  startedAt: number;
  endedAt: number;
  durationS: number;
  overdue: boolean;
  notes: SeizureNoteKey[];
}

const VALID_NOTES = new Set<string>(["fall", "breathing", "repeated"]);

/** Метка времени HH:MM в локальном часовом поясе устройства очевидца. */
export function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function readRawStorage(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Начало идущего приступа из sessionStorage (переживает перезагрузку страницы). */
export function readSavedStart(key: string, now = Date.now()): number | null {
  const raw = readRawStorage(key);
  const saved = raw ? Number(raw) : NaN;
  return Number.isFinite(saved) && saved > 0 && now - saved >= 0 && now - saved < MAX_SEIZURE_SECONDS * 1000
    ? saved
    : null;
}

export function saveSummary(key: string, summary: SeizureSummary): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(summary));
  } catch {
    // sessionStorage может быть недоступен в приватном режиме.
  }
}

/** Безопасный разбор последней сводки приступа; устаревшие (>2 ч) и битые записи отбрасываются. */
export function parseSavedSummary(raw: string | null, now = Date.now()): SeizureSummary | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SeizureSummary>;
    if (
      typeof parsed.startedAt !== "number" ||
      typeof parsed.endedAt !== "number" ||
      typeof parsed.durationS !== "number" ||
      !Number.isFinite(parsed.startedAt) ||
      !Number.isFinite(parsed.endedAt) ||
      !Number.isFinite(parsed.durationS)
    ) {
      return null;
    }
    if (now - parsed.endedAt > MAX_SEIZURE_SECONDS * 1000) return null;
    const notes = Array.isArray(parsed.notes)
      ? parsed.notes.filter((n): n is SeizureNoteKey => typeof n === "string" && VALID_NOTES.has(n))
      : [];
    return {
      startedAt: parsed.startedAt,
      endedAt: parsed.endedAt,
      durationS: Math.max(0, Math.min(MAX_SEIZURE_SECONDS, Math.round(parsed.durationS))),
      overdue: Boolean(parsed.overdue),
      notes,
    };
  } catch {
    return null;
  }
}
