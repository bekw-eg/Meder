import { z } from "zod";
import type { MedicalFlagType } from "@/lib/card-view";

/**
 * Валидация формы карточки. Ограничения совпадают с CHECK-ограничениями
 * в БД, чтобы пользователь видел понятную ошибку, а не ошибку Postgres.
 */

export const FLAG_TYPES = [
  "autism",
  "cerebral_palsy",
  "epilepsy",
  "pacemaker",
  "diabetes",
  "allergy",
  "other",
] as const satisfies readonly MedicalFlagType[];

export const LIMITS = {
  personName: 80,
  summary: 300,
  listItems: 10,
  listItem: 120,
  flags: 10,
  flagNote: 300,
  contacts: 5,
  contactName: 80,
  relation: 40,
} as const;

const PHONE = /^\+?[0-9][0-9 ()-]{4,22}$/;

const flagSchema = z.object({
  type: z.enum(FLAG_TYPES, "Выберите тип метки"),
  note: z.string().trim().max(LIMITS.flagNote, `Не больше ${LIMITS.flagNote} символов`).default(""),
  visible_level: z.enum(["public", "medic"]),
});

const contactSchema = z.object({
  name: z.string().trim().min(1, "Укажите имя").max(LIMITS.contactName, "Слишком длинное имя"),
  relation: z.string().trim().max(LIMITS.relation, "Слишком длинно").default(""),
  phone: z
    .string()
    .trim()
    .regex(PHONE, "Телефон: цифры, пробелы, скобки, дефис; можно + в начале"),
});

const lines = (label: string) =>
  z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .pipe(
      z
        .array(z.string().max(LIMITS.listItem, `${label}: пункт длиннее ${LIMITS.listItem} символов`))
        .max(LIMITS.listItems, `${label}: не больше ${LIMITS.listItems} пунктов`),
    );

const currentYear = () => new Date().getFullYear();

export const cardFormSchema = z
  .object({
    personName: z
      .string()
      .trim()
      .min(1, "Укажите имя")
      .max(LIMITS.personName, `Не больше ${LIMITS.personName} символов`),
    birthYear: z
      .string()
      .trim()
      .default("")
      .refine((v) => v === "" || (/^\d{4}$/.test(v) && +v >= 1900 && +v <= currentYear()), "Год в формате 2015")
      .transform((v) => (v === "" ? null : Number(v))),
    summary: z.string().trim().max(LIMITS.summary, `Не больше ${LIMITS.summary} символов`).default(""),
    doList: lines("Что делать"),
    dontList: lines("Чего не делать"),
    showBirthYear: z.boolean(),
    flags: z.array(flagSchema).max(LIMITS.flags, `Не больше ${LIMITS.flags} меток`),
    contacts: z
      .array(contactSchema)
      .min(1, "Добавьте хотя бы один контакт — его номер увидит тот, кто отсканирует QR")
      .max(LIMITS.contacts, `Не больше ${LIMITS.contacts} контактов`),
    pin: z
      .string()
      .trim()
      .default("")
      .refine((v) => v === "" || /^[0-9]{4,8}$/.test(v), "ПИН — от 4 до 8 цифр"),
    removePin: z.boolean(),
    consent: z.literal(true, "Без согласия карточку сохранить нельзя"),
  })
  .refine((v) => v.summary.length > 0 || v.doList.length > 0, {
    message: "Заполните «Главное» или хотя бы один пункт «Что делать»",
    path: ["summary"],
  });

export type CardFormValues = z.output<typeof cardFormSchema>;
export type FieldErrors = Record<string, string>;

function parseJsonArray(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string" || value === "") return [];
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** Разбор FormData формы карточки. Ошибки — по путям полей ("contacts.0.phone"). */
export function parseCardForm(
  formData: FormData,
): { success: true; data: CardFormValues } | { success: false; errors: FieldErrors } {
  const raw = {
    personName: formData.get("personName") ?? "",
    birthYear: formData.get("birthYear") ?? "",
    summary: formData.get("summary") ?? "",
    doList: formData.get("doList") ?? "",
    dontList: formData.get("dontList") ?? "",
    showBirthYear: formData.get("showBirthYear") === "on",
    flags: parseJsonArray(formData.get("flags")),
    contacts: parseJsonArray(formData.get("contacts")),
    pin: formData.get("pin") ?? "",
    removePin: formData.get("removePin") === "on",
    consent: formData.get("consent") === "on",
  };

  const parsed = cardFormSchema.safeParse(raw);
  if (parsed.success) return { success: true, data: parsed.data };

  const errors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path.join(".") || "form";
    errors[key] ??= issue.message;
  }
  return { success: false, errors };
}
