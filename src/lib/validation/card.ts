import { z } from "zod";
import { MEDIC_ACCESS_MODES, type MedicalFlagType } from "@/lib/card-view";
import { normalizePhoneForSave, validatePhone } from "@/lib/phone";
import { parseSeizureMinutes } from "@/lib/seizure";
import { COMMUNICATOR_ITEMS, normalizeCommunicator } from "@/lib/communicator";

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

/** Оставляет в поле веса только цифры (до 3 знаков и не более 1 знака после точки/запятой). */
export function sanitizeWeightInput(raw: string): string {
  const cleaned = raw.replace(/,/g, ".").replace(/[^0-9.]/g, "");
  if (!cleaned) return "";
  const [intRaw = "", ...rest] = cleaned.split(".");
  const intPart = intRaw.replace(/^0+(?=\d)/, "").slice(0, 3);
  if (rest.length === 0) return intPart;
  if (!intPart) return rest.join("").slice(0, 3);
  const decPart = rest.join("").slice(0, 1);
  return `${intPart}.${decPart}`;
}

export const LIMITS = {
  personName: 80,
  summary: 300,
  listItems: 10,
  listItem: 120,
  flags: 10,
  flagNote: 300,
  medications: 500,
  rescueMeds: 300,
  contacts: 5,
  contactName: 80,
  relation: 40,
} as const;

const flagSchema = z.object({
  /** Только для правок «Второго родителя»: по id сервер находит видимость, заданную владельцем. */
  id: z.uuid().optional().catch(undefined),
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
    .superRefine((val, ctx) => {
      const err = validatePhone(val);
      if (err) {
        ctx.addIssue({ code: "custom", message: err });
      }
    })
    .transform((val) => normalizePhoneForSave(val)),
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

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isValidBirthDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, day] = value.split("-").map(Number);
  if (y < 1900) return false;
  const parsed = new Date(Date.UTC(y, m - 1, day));
  if (parsed.getUTCFullYear() !== y || parsed.getUTCMonth() + 1 !== m || parsed.getUTCDate() !== day) {
    return false;
  }
  return value <= todayIsoDate();
}

export const cardFormSchema = z
  .object({
    personName: z
      .string()
      .trim()
      .min(1, "Укажите имя")
      .max(LIMITS.personName, `Не больше ${LIMITS.personName} символов`),
    birthDate: z
      .string()
      .trim()
      .default("")
      .refine((v) => v === "" || isValidBirthDate(v), "Укажите реальную дату рождения (не в будущем)")
      .transform((v) => (v === "" ? null : v)),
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
    showPhoto: z.boolean(),
    removePhoto: z.boolean(),
    weightKg: z
      .string()
      .trim()
      .default("")
      .transform((v) => v.replace(",", "."))
      .refine((v) => v === "" || (/^\d{1,3}(\.\d)?$/.test(v) && Number(v) >= 1 && Number(v) <= 250), {
        message: "Укажите вес от 1 до 250 кг (например, 28 или 28.5)",
      })
      .transform((v) => (v === "" ? null : Number(v))),
    medications: z
      .string()
      .trim()
      .max(LIMITS.medications, `Не больше ${LIMITS.medications} символов`)
      .default(""),
    rescueMeds: z
      .string()
      .trim()
      .max(LIMITS.rescueMeds, `Не больше ${LIMITS.rescueMeds} символов`)
      .default(""),
    flags: z.array(flagSchema).max(LIMITS.flags, `Не больше ${LIMITS.flags} меток`),
    contacts: z
      .array(contactSchema)
      .min(1, "Добавьте хотя бы один контакт — его номер увидит тот, кто отсканирует QR")
      .max(LIMITS.contacts, `Не больше ${LIMITS.contacts} контактов`),
    pin: z
      .string()
      .trim()
      .default("")
      .refine((v) => v === "" || /^[0-9]{6,8}$/.test(v), "ПИН — от 6 до 8 цифр"),
    removePin: z.boolean(),
    medicAccess: z.enum(MEDIC_ACCESS_MODES, "Выберите, как медик откроет данные"),
    seizureTimer: z
      .string()
      .default("")
      .transform((v) => parseSeizureMinutes(v))
      .refine((v) => v !== undefined, "Выберите порог из списка")
      .transform((v) => v ?? null),
    communicator: z
      .array(z.enum(COMMUNICATOR_ITEMS, "Неизвестная картинка"))
      .max(COMMUNICATOR_ITEMS.length)
      .transform((v) => normalizeCommunicator(v)),
    consent: z.literal(true, "Без согласия карточку сохранить нельзя"),
  })
  .transform((v) => ({
    ...v,
    birthYear: v.birthDate ? Number(v.birthDate.slice(0, 4)) : v.birthYear,
  }))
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
    birthDate: formData.get("birthDate") ?? "",
    birthYear: formData.get("birthYear") ?? "",
    summary: formData.get("summary") ?? "",
    doList: formData.get("doList") ?? "",
    dontList: formData.get("dontList") ?? "",
    showBirthYear: formData.get("showBirthYear") === "on",
    showPhoto: formData.get("showPhoto") === "on",
    removePhoto: formData.get("removePhoto") === "1",
    weightKg: formData.get("weightKg") ?? "",
    medications: formData.get("medications") ?? "",
    rescueMeds: formData.get("rescueMeds") ?? "",
    flags: parseJsonArray(formData.get("flags")),
    contacts: parseJsonArray(formData.get("contacts")),
    pin: formData.get("pin") ?? "",
    removePin: formData.get("removePin") === "on",
    medicAccess: formData.get("medicAccess") ?? "",
    seizureTimer: formData.get("seizureTimer") ?? "",
    communicator: formData.getAll("communicator"),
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
