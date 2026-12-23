import type { Enums, Tables } from "@/lib/supabase/database.types";

export type FamilyRole = Enums<"family_role">;
export type Member = Pick<Tables<"family_members">,
  "id" | "revision" | "label" | "email" | "role" | "hours" | "deadline" | "accepted_at">;
export type FamilyReview = Pick<Tables<"family_reviews">, "days" | "due_at" | "telegram">;
export type FamilyEvent = Pick<Tables<"family_events">, "id" | "label" | "role" | "kind" | "happened_at">;

export const roles = ["viewer", "editor", "sitter"] as const;
export const shifts = [1, 4, 8, 24, 72, 168];
export const intervals = [0, 7, 30, 90, 180, 365];

export const roleTitles = {
  viewer: "Близкий",
  editor: "Второй родитель",
  sitter: "Няня",
} satisfies Record<FamilyRole, string>;

export const permissions = {
  viewer: "Видит памятку, открытые метки и основной номер. Без права редактирования.",
  editor: "Может менять данные, контакты и памятку. Видит и редактирует закрытые медицинские сведения. Кто видит метки, решает владелец.",
  sitter: "Видит памятку, открытые метки и основной номер до конца смены.",
} satisfies Record<FamilyRole, string>;

export const eventNames: Record<string, string> = {
  invite: "Приглашение создано",
  accept: "Приглашение принято",
  decline: "Приглашение отклонено",
  revoke: "Доступ отозван",
  leave: "Участник вышел",
  expire: "Срок истёк",
  change: "Права изменены",
  edit: "Данные карточки изменены",
};

export function timeLeft(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const part = (n: number) => String(n).padStart(2, "0");
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(part).join(":");
}
