import { fmt, type Locale } from "./index";
import type { Dictionary } from "./dictionaries/types";

/** «2017 г. р. (около 9 лет)». Склонение «года / лет» — по правилам русского языка. */
export function ageLine(
  card: Dictionary["card"],
  birthYear: number | null,
  nowYear = new Date().getFullYear(),
): string | null {
  if (!birthYear) return null;
  const year = fmt(card.yearOfBirth, { year: birthYear });
  const age = nowYear - birthYear;
  if (age < 0 || age > 130) return year;
  const one = age % 10 === 1 && age % 100 !== 11;
  return `${year} ${fmt(card.ageApprox, { age, unit: one ? card.ageUnitOne : card.ageUnitOther })}`;
}

function parseIsoDateParts(birthDate: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [year, month, day] = birthDate.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() + 1 !== month || dt.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day };
}

export function formatBirthDate(locale: Locale, birthDate: string): string {
  const parts = parseIsoDateParts(birthDate);
  if (!parts) return birthDate;

  if (locale === "en") {
    const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(dt);
  }

  return `${String(parts.day).padStart(2, "0")}.${String(parts.month).padStart(2, "0")}.${parts.year}`;
}

export function exactAge(birthDate: string, now = new Date()): number | null {
  const parts = parseIsoDateParts(birthDate);
  if (!parts) return null;
  let age = now.getFullYear() - parts.year;
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();
  if (currentMonth < parts.month || (currentMonth === parts.month && currentDay < parts.day)) {
    age -= 1;
  }
  if (age < 0 || age > 130) return null;
  return age;
}

export function exactAgeUnit(card: Dictionary["card"], age: number): string {
  const mod10 = age % 10;
  const mod100 = age % 100;
  if (mod10 === 1 && mod100 !== 11) return card.ageUnitExactOne;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return card.ageUnitExactFew;
  return card.ageUnitExactMany;
}

export function birthDateWithAge(
  locale: Locale,
  card: Dictionary["card"],
  birthDate: string,
  now = new Date(),
): string {
  const formatted = formatBirthDate(locale, birthDate);
  const age = exactAge(birthDate, now);
  if (age === null) return formatted;
  return `${formatted} (${age} ${exactAgeUnit(card, age)})`;
}

export function birthLine(
  locale: Locale,
  card: Dictionary["card"],
  birthYear: number | null,
  birthDate: string | null,
  now = new Date(),
): string | null {
  if (birthDate && parseIsoDateParts(birthDate)) {
    return birthDateWithAge(locale, card, birthDate, now);
  }
  return ageLine(card, birthYear, now.getFullYear());
}

/** ISO-дата обновления карточки → локализованная дата (без времени). */
export function formatUpdatedDate(locale: Locale, iso: string): string | null {
  const datePart = iso.slice(0, 10);
  if (!parseIsoDateParts(datePart)) return null;
  return formatBirthDate(locale, datePart);
}
