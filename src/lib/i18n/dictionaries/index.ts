import type { Locale } from "../index";
import { en } from "./en";
import { kk } from "./kk";
import { ru } from "./ru";
import type { Dictionary } from "./types";

export type { Dictionary, MedicLabels, LocationLabels, SeizureLabels, CommunicatorLabels } from "./types";

const DICTIONARIES: Record<Locale, Dictionary> = { ru, kk, en };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
