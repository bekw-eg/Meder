import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";
import { resetDemoState, DEMO, telegramRequests } from "./helpers";

/**
 * Аудит доступа: два независимых владельца и посторонний без входа. Запросы идут
 * напрямую в API и Storage, минуя интерфейс, — как это сделал бы нарушитель.
 * Права на таблицы и функции перечислены в supabase/tests/access_grants.test.sql.
 */
const { url, anonKey, serviceKey } = getLocalSupabase() as Record<"url" | "anonKey" | "serviceKey", string>;
assertLocal(url);
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(url, serviceKey, options);
const password = randomUUID();

async function createOwner(personName: string) {
  const email = `${randomUUID().slice(0, 8)}@meder.test`;
  const { data } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  const api = createClient(url, anonKey, options);
  await api.auth.signInWithPassword({ email, password });
  const { data: card } = await db.from("cards").insert({
    owner_id: data.user!.id, public_code: randomUUID(), person_name: personName,
    medications: "Private-Medicine", consent_at: new Date().toISOString(),
  }).select("id,public_code,bracelet_code,updated_at").single().throwOnError();
  return { id: data.user!.id, email, api, card: card! };
}

test("фото недоступно другому владельцу и посторонним", async () => {
  const [owner, stranger] = await Promise.all([createOwner("Владелец"), createOwner("Посторонний")]);
  const image = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==", "base64");
  const type = { contentType: "image/jpeg" };
  const path = `${owner.id}/${randomUUID()}.jpg`;
  const own = `${stranger.id}/${randomUUID()}.jpg`;
  const files = (api: typeof db) => api.storage.from("card-photos");
  // Контроль: файлы кладёт сервер, владелец читает свои.
  expect((await files(db).upload(path, image, type)).error).toBeNull();
  expect((await files(db).upload(own, image, type)).error).toBeNull();
  expect((await files(owner.api).createSignedUrl(path, 60)).error).toBeNull();
  // Напрямую не пишет и сам владелец: испорченный или пропавший файл остановил
  // бы резервную копию фотографий всех аккаунтов.
  expect((await files(owner.api).upload(`${owner.id}/a+b.jpg`, image, type)).error).not.toBeNull();
  expect((await files(owner.api).upload(path, image, { ...type, upsert: true })).error).not.toBeNull();
  expect((await files(owner.api).remove([path])).data ?? []).toEqual([]);

  for (const api of [stranger.api, createClient(url, anonKey, options)]) {
    expect((await files(api).list(owner.id)).data ?? []).toEqual([]);
    expect((await files(api).download(path)).error).not.toBeNull();
    expect((await files(api).createSignedUrl(path, 60)).error).not.toBeNull();
    expect((await files(api).upload(`${owner.id}/${randomUUID()}.jpg`, image, type)).error).not.toBeNull();
    expect((await files(api).upload(path, image, { ...type, upsert: true })).error).not.toBeNull();
    expect((await files(api).move(own, `${owner.id}/moved.jpg`)).error).not.toBeNull();
    expect((await files(api).copy(path, `${stranger.id}/copied.jpg`)).error).not.toBeNull();
  }
  expect((await fetch(files(db).getPublicUrl(path).data.publicUrl)).ok).toBe(false);
  // Чужой путь нельзя привязать и к своей карточке: иначе сервер подписал бы ссылку.
  expect((await stranger.api.from("cards").update({ photo_path: path }).eq("id", stranger.card.id)).error?.code).toBe("23514");
});

test("чужая карточка закрыта в кабинете и при подмене id в серверных действиях", async ({ page }) => {
  const [owner, stranger] = await Promise.all([createOwner("Private-Name"), createOwner("Своя карточка")]);
  await page.goto("/login");
  await page.locator("#signin-email").fill(stranger.email);
  await page.locator("#signin-password").fill(password);
  await page.getByRole("button", { name: "Войти", exact: true }).click();
  await expect(page).toHaveURL("/dashboard", { timeout: 30_000 });

  for (const section of ["edit", "qr", "ids", "check", "family", "qr/png"]) {
    const response = await page.request.get(`/dashboard/cards/${owner.card.id}/${section}`);
    const body = await response.text();
    for (const secret of ["Private-Name", "Private-Medicine", owner.card.public_code, owner.card.bracelet_code]) {
      expect(body.includes(secret), `${section}: ${secret}`).toBe(false);
    }
  }

  // Приглашаем «себя» редактором, подменив в запросе свою карточку на чужую.
  await page.goto(`/dashboard/cards/${stranger.card.id}/family`);
  let replaced = 0;
  await page.route("**/dashboard/cards/**", async (route) => {
    const body = route.request().postData();
    if (route.request().method() !== "POST" || !body?.includes(stranger.card.id)) return route.continue();
    replaced++;
    await route.continue({ postData: body.replaceAll(stranger.card.id, owner.card.id) });
  });
  await page.getByRole("button", { name: "Пригласить", exact: true }).click();
  await page.getByLabel("Имя для вас").fill("Взлом");
  await page.getByLabel("Почта получателя").fill("intruder@meder.test");
  await page.getByRole("radio", { name: "Второй родитель" }).check();
  await page.getByRole("button", { name: "Создать приглашение" }).click();
  await expect(page.getByText("Доступ изменился или закончился. Обновите страницу.")).toBeVisible();
  expect(replaced).toBe(1);
  const { data: members } = await db.from("family_members").select("id").eq("card_id", owner.card.id).throwOnError();
  expect(members).toEqual([]);
});

test("открытие медданных нельзя скрыть, израсходовав срочные уведомления", async ({ page, request }) => {
  await resetDemoState({ medicAccess: "break_glass" });
  const patch = await db.from("cards").update({ seizure_timer_minutes: 5 }).eq("id", DEMO.cardId);
  expect(patch.error).toBeNull();
  const offset = (await telegramRequests(request)).length;
  const messages = async () => (await telegramRequests(request)).slice(offset).map(({ payload }) => String(payload.text));

  await page.goto(`/c/${DEMO.code}`);
  const { data: scan } = await db.from("scan_log").select("id").eq("card_id", DEMO.cardId).single().throwOnError();
  const events = [{ event: "start" }, { event: "overdue" }, { event: "end", seconds: 1 }];
  for (const event of [...events, ...events, ...events]) {
    const response = await page.request.post(`/c/${DEMO.code}/seizure`, { data: { scanId: scan!.id, ...event } });
    expect(await response.json()).toEqual({ status: "noted" });
  }
  // Доля клиента (8 в час) исчерпана: девятое событие таймера уже не уходит.
  await expect.poll(async () => (await messages()).filter((text) => /приступ/i.test(text)).length).toBe(8);

  const opened = await page.request.post(`/c/${DEMO.code}/emergency`, { data: { confirm: true } });
  expect(opened.status()).toBe(200);
  await expect.poll(async () => (await messages()).filter((text) => text.includes("экстренный доступ")).length).toBe(1);
});
