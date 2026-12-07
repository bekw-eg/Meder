import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";

/** Данные из supabase/seed.sql (все выдуманные). */
export const DEMO = {
  code: "demo-arman-7Kq2xP9m",
  cardId: "22222222-2222-4222-8222-222222222222",
  pin: "2468",
  ownerEmail: "demo@meder.test",
  ownerPassword: "meder-demo-2026",
  ownerId: "11111111-1111-4111-8111-111111111111",
  fakeChatId: 990000001,
} as const;

/**
 * Возвращает демо-карточку в исходное состояние: сбрасывает счётчик попыток ПИН,
 * журнал и антидребезг, ставит режим доступа медика (по умолчанию — ПИН, как в seed).
 * Работает только с локальным Supabase.
 */
export async function resetDemoState({
  medicAccess = "pin",
  active = true,
}: { medicAccess?: "pin" | "break_glass"; active?: boolean } = {}): Promise<void> {
  const { url, serviceKey } = getLocalSupabase() as { url: string; serviceKey: string };
  assertLocal(url);

  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" };
  const card = `card_id=eq.${DEMO.cardId}`;

  for (const table of ["pin_attempts", "scan_log"]) {
    const res = await fetch(`${url}/rest/v1/${table}?${card}`, { method: "DELETE", headers });
    if (!res.ok) throw new Error(`reset ${table}: ${res.status} ${await res.text()}`);
  }

  const res = await fetch(`${url}/rest/v1/cards?id=eq.${DEMO.cardId}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ last_notified_at: null, is_active: active, public_code: DEMO.code, medic_access: medicAccess }),
  });
  if (!res.ok) throw new Error(`reset card: ${res.status} ${await res.text()}`);

  // Экстренный доступ без кода работает, только если у владельца подключён Telegram.
  // Чат выдуманный: e2e-сервер отправляет сообщения в локальный имитатор Telegram.
  const profile = await fetch(`${url}/rest/v1/profiles?id=eq.${DEMO.ownerId}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ telegram_chat_id: medicAccess === "break_glass" ? DEMO.fakeChatId : null }),
  });
  if (!profile.ok) throw new Error(`reset profile: ${profile.status} ${await profile.text()}`);
}
