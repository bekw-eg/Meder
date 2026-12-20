import "server-only";

import { requireUser } from "@/lib/auth";
import type { BraceletTouches } from "@/lib/bracelet";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** Карточка текущего владельца для страницы QR. Чужая — null (RLS). */
export async function getOwnCardForQr(cardId: string) {
  if (!isUuid(cardId)) return null;
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("cards")
    .select("id, person_name, public_code, is_active, bracelet_code, bracelet_lost_since, bracelet_notify_team, contacts (name, phone, priority), card_carriers(id, kind, label, code, enabled, revision, created_at, updated_at)")
    .order("created_at", { referencedTable: "card_carriers" })
    .eq("id", cardId)
    .maybeSingle();
  return data;
}

/**
 * Касания браслета посторонними для «Подробнее о браслете»: журнал открытий
 * с пометкой NFC. Своих открытий владельца в журнале нет. Ошибка чтения
 * не ломает страницу — просто «ещё не было».
 */
export async function getBraceletTouches(cardId: string, lostSince: string | null): Promise<BraceletTouches> {
  const { supabase } = await requireUser();
  const [last, sinceLost] = await Promise.all([
    supabase.from("scan_log").select("scanned_at").eq("card_id", cardId).eq("via", "nfc")
      .or("carrier_kind.is.null,carrier_kind.neq.extra")
      .order("scanned_at", { ascending: false }).limit(1).maybeSingle(),
    lostSince
      ? supabase.from("scan_log").select("id", { count: "exact", head: true }).eq("card_id", cardId).eq("via", "nfc").gte("scanned_at", lostSince)
          .or("carrier_kind.is.null,carrier_kind.neq.extra")
      : null,
  ]);
  return {
    last: last.data?.scanned_at ?? null,
    sinceLost: sinceLost ? sinceLost.count ?? 0 : null,
  };
}
