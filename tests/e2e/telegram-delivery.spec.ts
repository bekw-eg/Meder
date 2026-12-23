import { createClient } from "@supabase/supabase-js";
import { type APIRequestContext, expect, type Page, test } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";
import { DEMO, resetDemoState, telegramReplies, telegramRequests } from "./helpers";

/**
 * Очередь Telegram целиком: событие на карточке → задание в базе → ответ
 * имитатора Bot API → планировщик. Ожидание между попытками не выдерживаем:
 * сдвигаем срок задания в локальной базе.
 */
const { url, serviceKey } = getLocalSupabase() as { url: string; serviceKey: string };
assertLocal(url);
const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const jobs = async () => (await db.from("telegram_outbox").select("chat_id, next_attempt_at").eq("card_id", DEMO.cardId).throwOnError()).data!;
const undelivered = async () => (await db.from("telegram_undelivered").select("reason").eq("card_id", DEMO.cardId).throwOnError()).data!;
const makeDue = () => db.from("telegram_outbox").update({ next_attempt_at: new Date(Date.now() - 1000).toISOString() })
  .eq("card_id", DEMO.cardId).throwOnError();

async function runScheduler(request: APIRequestContext) {
  const response = await request.get("/api/internal/telegram-outbox", { headers: { Authorization: "Bearer meder-e2e-local-cron" } });
  expect(response.status()).toBe(200);
}

/** Открывает карточку: владельцу ставится одно тихое уведомление. */
async function openCard(page: Page, request: APIRequestContext) {
  const offset = (await telegramRequests(request)).length;
  await page.goto(`/c/${DEMO.code}`);
  return async () => (await telegramRequests(request)).slice(offset)
    .filter(({ payload }) => payload.chat_id === DEMO.fakeChatId).map(({ status }) => status);
}

test.beforeEach(async ({ request }) => {
  await resetDemoState({ telegram: true });
  await db.from("telegram_undelivered").delete().eq("card_id", DEMO.cardId).throwOnError();
  await telegramReplies(request, DEMO.fakeChatId, []);
});

test.afterAll(async () => {
  await db.from("telegram_undelivered").delete().eq("card_id", DEMO.cardId).throwOnError();
});

test("429: повтор не раньше, чем просит Telegram, и без дублей при двух запусках", async ({ page, request }) => {
  await telegramReplies(request, DEMO.fakeChatId, [{
    status: 429,
    body: { ok: false, error_code: 429, description: "Too Many Requests: retry after 300", parameters: { retry_after: 300 } },
  }]);
  const statuses = await openCard(page, request);
  await expect.poll(statuses).toEqual([429]);
  await expect.poll(async () => {
    const [job] = await jobs();
    return Math.round((Date.parse(job.next_attempt_at) - Date.now()) / 60_000);
  }).toBe(5);
  await runScheduler(request);
  expect(await statuses()).toEqual([429]);

  await makeDue();
  await Promise.all([runScheduler(request), runScheduler(request), runScheduler(request)]);
  expect(await statuses()).toEqual([429, 200]);
  expect(await jobs()).toEqual([]);
  expect(await undelivered()).toEqual([]);
});

test("сбой Telegram и таймаут: задание остаётся в очереди и доходит позже", async ({ page, request }) => {
  await telegramReplies(request, DEMO.fakeChatId, [{ status: 502 }, { status: 500, delay: 6000 }]);
  const statuses = await openCard(page, request);
  await expect.poll(statuses).toEqual([502]);
  await expect.poll(async () => (await jobs()).length).toBe(1);
  for (const expected of [[502, 500], [502, 500, 200]]) {
    await makeDue();
    await runScheduler(request);
    expect(await statuses()).toEqual(expected);
  }
  expect(await jobs()).toEqual([]);
});

test("бот заблокирован: чат отвязан, причина записана, экстренный доступ закрыт", async ({ page, request }) => {
  await resetDemoState({ medicAccess: "break_glass" });
  await telegramReplies(request, DEMO.fakeChatId, [{
    status: 403, body: { ok: false, error_code: 403, description: "Forbidden: bot was blocked by the user" },
  }]);
  const statuses = await openCard(page, request);
  await expect.poll(undelivered).toEqual([{ reason: "blocked" }]);
  await runScheduler(request);
  expect(await statuses()).toEqual([403]);
  const opened = await page.request.post(`/c/${DEMO.code}/emergency`, { data: { confirm: true } });
  expect(opened.status()).toBe(403);
});

test("чат отвязали, пока сообщение ждало: оно не уходит и не считается сбоем", async ({ page, request }) => {
  await telegramReplies(request, DEMO.fakeChatId, [{ status: 502 }]);
  const statuses = await openCard(page, request);
  await expect.poll(statuses).toEqual([502]);
  await db.from("profiles").update({ telegram_chat_id: null }).eq("id", DEMO.ownerId).throwOnError();
  await makeDue();
  await runScheduler(request);
  expect(await statuses()).toEqual([502]);
  expect(await jobs()).toEqual([]);
  expect(await undelivered()).toEqual([]);
});
