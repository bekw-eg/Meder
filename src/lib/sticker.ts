/**
 * Текст на наклейке, который читается без интернета: призыв и 103/112 всегда.
 * Номер главного контакта печатается по умолчанию — это единственный способ
 * связаться с семьёй, если у нашедшего нет интернета или не отвечает сервер.
 * Этот номер и так виден всем, кто отсканирует QR. Владелец может убрать его
 * или выбрать другой контакт. Имя — только по выбору владельца.
 * Настройки живут в адресе страницы печати, в базе не хранятся.
 */

export interface StickerContact {
  name: string;
  phone: string;
  priority: number;
}

export type StickerLang = "bilingual" | "ru" | "kk";

export interface StickerOptions {
  /** Имя на наклейке (первое слово из имени в карточке) или null. */
  name: string | null;
  /** Номер на наклейке или null. */
  phone: string | null;
  /** Индекс выбранного контакта в отсортированном списке или null. */
  phoneIndex: number | null;
}

type Params = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Язык текста на печатной наклейке. По умолчанию — двуязычный (KK + RU). */
export function parseStickerLang(params: Params): StickerLang {
  const raw = single(params.lang);
  if (raw === "ru" || raw === "kk" || raw === "bilingual") return raw;
  return "bilingual";
}

export function firstName(personName: string): string {
  return personName.trim().split(/\s+/)[0] ?? "";
}

export function sortContacts<T extends { priority: number }>(contacts: T[]): T[] {
  return [...contacts].sort((a, b) => a.priority - b.priority);
}

/**
 * `?name=1&phone=<индекс контакта>` → что печатать. Нет параметра phone —
 * главный контакт (по умолчанию); `phone=` (пусто) — без номера. Неверные
 * значения дают наклейку без номера.
 */
export function parseStickerOptions(
  params: Params,
  personName: string,
  contacts: StickerContact[],
): StickerOptions {
  const name = single(params.name) === "1" ? firstName(personName) || null : null;

  const sorted = sortContacts(contacts);
  const raw = single(params.phone);
  const index = raw === undefined ? 0 : /^[0-9]+$/.test(raw) ? Number(raw) : NaN;
  const contact = Number.isInteger(index) ? sorted[index] : undefined;

  return contact
    ? { name, phone: contact.phone, phoneIndex: index }
    : { name, phone: null, phoneIndex: null };
}
