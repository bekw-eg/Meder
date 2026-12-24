"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { optionalUser, requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { intervals, roles, shifts } from "@/lib/family";
import { familyStatus } from "@/lib/family-server";
import { hitLimitStrict } from "@/lib/rate-limit";
import { parseCardForm } from "@/lib/validation/card";
import type { CardFormState } from "../cards/actions";

const grant = z.object({
  role: z.enum(roles),
  hours: z.number().int().optional(),
}).refine(({ role, hours }) => role !== "sitter" || shifts.includes(hours ?? 0));

const member = { id: z.uuid(), revision: z.uuid() };
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("invite"), id: z.uuid(), label: z.string().trim().min(1).max(40),
    email: z.email().max(254), grant }),
  z.object({ action: z.literal("change"), ...member, grant }),
  z.object({ action: z.enum(["revoke", "leave", "accept", "decline"]), ...member }),
  z.object({ action: z.literal("review"), id: z.uuid(), days: z.number().int().refine(d => intervals.includes(d)), telegram: z.boolean() }),
]);
export type FamilyCommand = z.input<typeof command>;

const errors: Record<string, string> = {
  self: "Это ваша почта. У вас уже есть доступ владельца.",
  duplicate: "Для этого человека уже есть приглашение или доступ.",
  full: "В одной карточке может быть до 12 участников и приглашений.",
  denied: "Доступ изменился или закончился. Обновите страницу.",
  unverified: "Сначала подтвердите свою почту.",
  unlinked: "Сначала подключите свой Telegram.",
};
const failure = "Не удалось сохранить. Попробуйте ещё раз.";

export async function familyAction(input: FamilyCommand) {
  const { user } = await requireUser();
  const parsed = command.safeParse(input);
  if (!parsed.success) return { error: "Проверьте введённые данные." };
  const cmd = parsed.data;
  const db = createAdminClient();
  const rights = "grant" in cmd ? {
    p_role: cmd.grant.role, p_hours: cmd.grant.role === "sitter" ? cmd.grant.hours! : 0,
  } : undefined;
  if (cmd.action === "invite" && await hitLimitStrict("familyInvite", user.id) !== "allowed") {
    return { error: "Лимит приглашений исчерпан. Попробуйте через час." };
  }
  const { data, error } = cmd.action === "invite"
    ? await db.rpc("invite_family", { p_actor: user.id, p_card: cmd.id, p_label: cmd.label,
      p_email: cmd.email, ...rights! })
    : cmd.action === "review"
      ? await db.rpc("set_family_review", { p_actor: user.id, p_card: cmd.id, p_days: cmd.days, p_telegram: cmd.telegram })
      : await db.rpc("manage_family", { p_actor: user.id, p_id: cmd.id, p_revision: cmd.revision,
        p_action: cmd.action, ...rights });
  if (error || !data) return { error: failure };
  if (data !== "ok" && !z.uuid().safeParse(data).success) return { error: errors[data] ?? failure };
  revalidatePath("/dashboard", "layout");
  if (cmd.action === "leave" || cmd.action === "decline") redirect("/dashboard");
  if (cmd.action === "accept") redirect("/dashboard/family/" + cmd.id);
  return { ok: true };
}

export async function checkMembership(id: string) {
  const status = await familyStatus(id);
  if (!status) return null;
  return { revision: status.revision, version: status.cards.updated_at,
    remaining: status.deadline ? Date.parse(status.deadline) - Date.now() : null };
}

export async function saveFamilyCard(id: string, revision: string, version: string,
  _prev: CardFormState, formData: FormData): Promise<CardFormState> {
  const session = await optionalUser();
  if (!session) return { signedOut: true };
  const { user } = session;
  formData.set("medicAccess", "pin");
  const result = parseCardForm(formData);
  if (!result.success) return { errors: result.errors };
  const d = result.data;
  const { data, error } = await createAdminClient().rpc("edit_family_card", {
    p_actor: user.id, p_id: id, p_revision: revision, p_version: version,
    p_values: {
      person_name: d.personName, birth_year: d.birthYear, birth_date: d.birthDate,
      summary: d.summary, do_list: d.doList, dont_list: d.dontList,
      weight_kg: d.weightKg, medications: d.medications, rescue_meds: d.rescueMeds,
      seizure_timer_minutes: d.seizureTimer, communicator: d.communicator,
    },
    // The database keeps the owner's visibility and ignores visible_level here.
    p_flags: d.flags.map(flag => ({ ...flag, id: flag.id ?? null })), p_contacts: d.contacts,
  });
  if (error || data !== "ok") return { errors: { form: data === "conflict"
    ? "Карточку уже изменили. Обновите страницу, чтобы увидеть актуальные данные, и внесите правки ещё раз."
    : data === "denied" ? errors.denied : failure } };
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/family/" + id + "?saved=1");
}
