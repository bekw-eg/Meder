/**
 * Язык интерфейса. Простой словарь без внешних библиотек: русский по
 * умолчанию, казахский и английский. Выбор хранится в cookie; если его нет,
 * берём язык браузера (Accept-Language).
 *
 * Модуль чистый (без cookies/headers), поэтому покрыт юнит-тестами.
 */

export const LOCALES = ["ru", "kk", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "ru";
export const LOCALE_COOKIE = "meder_lang";

/** Название языка на нём самом — для переключателя. */
export const LOCALE_NAMES: Record<Locale, string> = {
  ru: "Русский",
  kk: "Қазақша",
  en: "English",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Разбор заголовка Accept-Language: языки по убыванию q. */
function parseAcceptLanguage(header: string | null | undefined): string[] {
  if (!header) return [];
  return header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number(q.slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((item) => item.tag && item.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .map((item) => item.tag.split("-")[0]);
}

/** Cookie важнее языка браузера; иначе — русский. */
export function pickLocale(cookieValue: string | null | undefined, acceptLanguage?: string | null): Locale {
  if (isLocale(cookieValue)) return cookieValue;
  for (const lang of parseAcceptLanguage(acceptLanguage)) {
    if (isLocale(lang)) return lang;
  }
  return DEFAULT_LOCALE;
}

/** Подстановка {имя} в шаблон. Неизвестные поля остаются как есть. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}
