import { fmt } from "./index";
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
