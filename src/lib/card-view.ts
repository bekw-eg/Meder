/**
 * Фильтрация данных карточки по уровню доступа.
 *
 * Это единственное место, где решается, что видит посторонний.
 * Функция чистая (без БД), поэтому покрыта юнит-тестами.
 *
 *  public — любой по QR: имя, главное, «делай / не делай», ОДИН главный
 *           контакт, метки уровня public, поля, разрешённые в public_fields.
 *  medic  — после ПИН-кода или экстренного доступа (Break-Glass): плюс все
 *           метки, все контакты, год рождения и фото.
 */

export type AccessLevel = "public" | "medic";

/** Уровень в журнале: emergency — данные медика открыты кнопкой без ПИН. */
export type ScanAccessLevel = AccessLevel | "emergency";

/** Как медик получает данные уровня medic (выбирает владелец). */
export type MedicAccessMode = "break_glass" | "pin";
export const MEDIC_ACCESS_MODES = ["break_glass", "pin"] as const satisfies readonly MedicAccessMode[];

export type MedicalFlagType =
  | "pacemaker"
  | "epilepsy"
  | "autism"
  | "cerebral_palsy"
  | "diabetes"
  | "allergy"
  | "other";

export const CRITICAL_FLAG_TYPES: ReadonlySet<MedicalFlagType> = new Set(["allergy", "pacemaker"]);

export interface CardRecord {
  id: string;
  person_name: string;
  birth_year: number | null;
  birth_date?: string | null;
  photo_url: string | null;
  summary: string;
  do_list: string[];
  dont_list: string[];
  public_fields: unknown;
  weight_kg?: number | null;
  medications?: string;
  rescue_meds?: string;
  updated_at?: string | null;
}

export interface FlagRecord {
  type: MedicalFlagType;
  note: string;
  visible_level: "public" | "medic";
  position: number;
}

export interface ContactRecord {
  name: string;
  relation: string;
  phone: string;
  priority: number;
}

export interface CardView {
  level: AccessLevel;
  personName: string;
  summary: string;
  doList: string[];
  dontList: string[];
  birthYear: number | null;
  birthDate: string | null;
  photoUrl: string | null;
  weightKg: number | null;
  medications: string;
  rescueMeds: string;
  updatedAt: string | null;
  flags: { type: MedicalFlagType; note: string }[];
  contacts: { name: string; relation: string; phone: string }[];
}

/** Необязательные поля, которые владелец может открыть для всех. */
export const OPTIONAL_PUBLIC_FIELDS = ["birth_year", "photo"] as const;
export type OptionalPublicField = (typeof OPTIONAL_PUBLIC_FIELDS)[number];

export function parsePublicFields(value: unknown): Record<OptionalPublicField, boolean> {
  const obj = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return {
    birth_year: obj.birth_year === true,
    photo: obj.photo === true,
  };
}

export function buildCardView(
  card: CardRecord,
  flags: FlagRecord[],
  contacts: ContactRecord[],
  level: AccessLevel,
): CardView {
  const isMedic = level === "medic";
  const publicFields = parsePublicFields(card.public_fields);

  const sortedContacts = [...contacts].sort((a, b) => a.priority - b.priority);
  const visibleContacts = isMedic ? sortedContacts : sortedContacts.slice(0, 1);

  const visibleFlags = [...flags]
    .sort((a, b) => a.position - b.position)
    .filter((f) => isMedic || f.visible_level === "public");

  return {
    level,
    personName: card.person_name,
    summary: card.summary,
    doList: [...card.do_list],
    dontList: [...card.dont_list],
    birthYear: isMedic || publicFields.birth_year ? card.birth_year : null,
    birthDate: isMedic || publicFields.birth_year ? (card.birth_date ?? null) : null,
    photoUrl: isMedic || publicFields.photo ? card.photo_url : null,
    weightKg: isMedic ? (card.weight_kg ?? null) : null,
    medications: isMedic ? (card.medications ?? "") : "",
    rescueMeds: isMedic ? (card.rescue_meds ?? "") : "",
    updatedAt: isMedic ? (card.updated_at ?? null) : null,
    // Только нужные поля — без id, card_id, visible_level и т. п.
    flags: visibleFlags.map((f) => ({ type: f.type, note: f.note })),
    contacts: visibleContacts.map((c) => ({ name: c.name, relation: c.relation, phone: c.phone })),
  };
}

/**
 * Экстренный доступ (Break-Glass). Кнопку «Я медик» может нажать любой, у кого
 * есть ссылка, поэтому отдаём только то, что нужно медику на месте: все метки,
 * вес, лекарства, экстренный препарат и год рождения. Не отдаём фото (если
 * владелец не открыл его всем), полную дату рождения и номера семьи кроме
 * главного — они остаются за ПИН-кодом.
 */
export function buildEmergencyView(card: CardRecord, flags: FlagRecord[], contacts: ContactRecord[]): CardView {
  const medic = buildCardView(card, flags, contacts, "medic");
  return {
    ...medic,
    photoUrl: parsePublicFields(card.public_fields).photo ? card.photo_url : null,
    birthDate: null,
    contacts: medic.contacts.slice(0, 1),
  };
}

export const FLAG_LABELS: Record<MedicalFlagType, string> = {
  pacemaker: "Кардиостимулятор",
  epilepsy: "Эпилепсия",
  autism: "Аутизм (РАС)",
  cerebral_palsy: "ДЦП",
  diabetes: "Диабет",
  allergy: "Аллергия",
  other: "Другое",
};

/** Номер для ссылки tel: — только цифры и ведущий плюс. */
export function telHref(phone: string): string {
  const cleaned = phone.replace(/[^0-9+]/g, "").replace(/(?!^)\+/g, "");
  return `tel:${cleaned}`;
}
