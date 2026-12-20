import "server-only";

import { createHash } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { mainActive } from "@/lib/carriers";
import { recipientChats } from "@/lib/notify";
import { isUuid } from "@/lib/owner-cards";
import { normalizePhoneForSave, validatePhone } from "@/lib/phone";
import { isTelegramConfigured } from "@/lib/telegram/api";
import type { Database } from "@/lib/supabase/database.types";

export const checkFields = "id, person_name, public_code, is_active, bracelet_lost_since, pin_hash, medic_access, missing_since, updated_at, summary, contacts(name, phone, priority), card_checks(*), card_carriers(kind,enabled,revision)";

type Tables = Database["public"]["Tables"];
type CheckCard = Pick<Tables["cards"]["Row"], "id" | "is_active" | "updated_at" | "summary" | "medic_access" | "pin_hash"> & {
  contacts: Pick<Tables["contacts"]["Row"], "name" | "phone" | "priority">[];
  card_checks: Tables["card_checks"]["Row"] | null;
  card_carriers: Pick<Tables["card_carriers"]["Row"], "kind" | "enabled" | "revision">[];
};

export async function checkRecipients(userId: string) {
  return isTelegramConfigured() ? (await recipientChats(userId)).sort((a, b) => a - b) : [];
}

function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function reviewCard(card: CheckCard, chats: number[]) {
  const contacts = [...card.contacts].sort((a, b) => a.priority - b.priority);
  const primary = contacts[0];
  const main = primary && !validatePhone(primary.phone) ? primary : null;
  const backup = contacts.slice(1).find(c => !validatePhone(c.phone) &&
    (!main || normalizePhoneForSave(main.phone) !== normalizePhoneForSave(c.phone)));
  const linked = chats.length > 0;
  const emergency = card.medic_access === "break_glass";
  const accessReady = emergency ? linked : Boolean(card.pin_hash);
  const ready = Boolean(main && card.summary.trim() && mainActive(card) && accessReady);
  // updated_at excludes routine scan notifications. Contacts live in a separate table.
  const version = digest([card.id, card.updated_at, contacts, card.card_carriers.find(c => c.kind === "main")?.revision]);
  const fingerprint = version + "." + digest([card.id, chats]);
  const previous = card.card_checks;
  // A change of recipients invalidates only the Telegram test.
  const run = !ready || !previous?.fingerprint.startsWith(version + ".") ? null
    : previous.fingerprint === fingerprint ? previous
    : { ...previous, completed_at: null, telegram: "pending" };
  const step = !run ? 1 : !run.scanned_at ? 2 : !run.completed_at ? 3 : 4;
  return {
    fingerprint, previous, run,
    view: {
      step, ready, linked, emergency, accessReady, mainDisabled: card.is_active && !mainActive(card),
      main, backup: backup ?? null, changed: Boolean(previous && !run),
      token: digest([fingerprint, previous?.revision]),
      telegram: run?.telegram, completed: run?.completed_at,
    },
  };
}

export async function loadCheck(id: string) {
  if (!isUuid(id)) return null;
  const { supabase, user } = await requireUser();
  const [{ data: card, error }, chats] = await Promise.all([
    supabase.from("cards").select(checkFields).eq("id", id).eq("owner_id", user.id).maybeSingle(),
    checkRecipients(user.id),
  ]);
  if (error) throw error;
  if (!card) return null;
  const review = reviewCard(card, chats);
  let scan: string | null = null;
  if (review.run && !review.run.scanned_at) {
    const { data, error } = await supabase.from("scan_log").select("scanned_at")
      .eq("card_id", id).eq("access_level", "public").eq("via", "qr").gte("scanned_at", review.run.started_at)
      .eq("carrier_kind", "main")
      .order("scanned_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    scan = data?.scanned_at ?? null;
  }
  return { card, ...review, view: { ...review.view, scan } };
}
