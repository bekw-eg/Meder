import type { APIRequestContext } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";

/** Данные из supabase/seed.sql (все выдуманные). */
export const DEMO = {
  code: "demo-arman-7Kq2xP9m",
  braceletCode: "demo-arman-band-4Hx7Wc",
  cardId: "22222222-2222-4222-8222-222222222222",
  pin: "2468",
  ownerEmail: "demo@meder.test",
  ownerPassword: "meder-demo-2026",
  ownerId: "11111111-1111-4111-8111-111111111111",
  fakeChatId: 990000001,
} as const;

/**
 * Возвращает демо-карточку в исходное состояние: сбрасывает счётчик попыток ПИН,
 * журнал и антидребезг, ставит режим доступа медика (по умолчанию — ПИН, как в seed)
 * и статус браслета: ok — при владельце; pending — только что отмечен потерянным
 * (30 минут ещё открывает карточку); blocked — отмечен 31 минуту назад.
 * Работает только с локальным Supabase.
 */
export async function resetDemoState({
  medicAccess = "pin",
  active = true,
  telegram = medicAccess === "break_glass",
  bracelet = "ok",
}: {
  medicAccess?: "pin" | "break_glass";
  active?: boolean;
  telegram?: boolean;
  bracelet?: "ok" | "pending" | "blocked";
} = {}): Promise<void> {
  const { url, serviceKey } = getLocalSupabase() as { url: string; serviceKey: string };
  assertLocal(url);

  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" };
  const card = `card_id=eq.${DEMO.cardId}`;

  for (const table of ["pin_attempts", "scan_log", "telegram_outbox"]) {
    const res = await fetch(`${url}/rest/v1/${table}?${card}`, { method: "DELETE", headers });
    if (!res.ok) throw new Error(`reset ${table}: ${res.status} ${await res.text()}`);
  }

  // Лимит ПИН с одного клиента и прочие счётчики карточки (ключи содержат id карточки).
  const limits = await fetch(`${url}/rest/v1/rate_limit_hits?key=like.*${DEMO.cardId}*`, { method: "DELETE", headers });
  if (!limits.ok) throw new Error(`reset rate_limit_hits: ${limits.status} ${await limits.text()}`);

  const res = await fetch(`${url}/rest/v1/cards?id=eq.${DEMO.cardId}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      last_notified_at: null,
      is_active: active,
      public_code: DEMO.code,
      medic_access: medicAccess,
      bracelet_code: DEMO.braceletCode,
      bracelet_lost_since:
        bracelet === "ok" ? null : new Date(Date.now() - (bracelet === "blocked" ? 31 : 0) * 60 * 1000).toISOString(),
      bracelet_notify_team: false,
    }),
  });
  if (!res.ok) throw new Error(`reset card: ${res.status} ${await res.text()}`);

  // Экстренный доступ без кода работает, только если у владельца подключён Telegram.
  // Чат выдуманный: e2e-сервер отправляет сообщения в локальный имитатор Telegram.
  const profile = await fetch(`${url}/rest/v1/profiles?id=eq.${DEMO.ownerId}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ telegram_chat_id: telegram ? DEMO.fakeChatId : null, notification_locale: "ru", public_scan_sound: false }),
  });
  if (!profile.ok) throw new Error(`reset profile: ${profile.status} ${await profile.text()}`);
}

const botUrl = `http://127.0.0.1:${process.env.E2E_BOT_PORT ?? Number(process.env.E2E_PORT ?? "3100") + 1}`;

export async function telegramRequests(request: APIRequestContext) {
  const response = await request.get(`${botUrl}/requests`);
  if (!response.ok()) throw new Error(`Telegram mock log: ${response.status()}`);
  return await response.json() as { method: string; payload: Record<string, unknown>; status: number }[];
}

/** Следующие ответы имитатора для чата; дальше он снова отвечает 200. delay — задержка ответа, мс. */
export async function telegramReplies(
  request: APIRequestContext,
  chatId: number,
  replies: { status?: number; body?: unknown; delay?: number }[],
) {
  const response = await request.post(`${botUrl}/replies`, { data: { chat_id: chatId, replies } });
  if (!response.ok()) throw new Error(`Telegram mock replies: ${response.status()}`);
}
