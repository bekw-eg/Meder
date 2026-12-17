import "server-only";

import { requireUser } from "@/lib/auth";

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
    .select("id, person_name, public_code, is_active, bracelet_code, bracelet_lost_since, contacts (name, phone, priority)")
    .eq("id", cardId)
    .maybeSingle();
  return data;
}
