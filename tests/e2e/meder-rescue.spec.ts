import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";
import { telegramRequests } from "./helpers";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const open = (page: Page) => page.getByRole("button", { name: /Я рядом с ребёнком/ }).click();

test("Rescue: два телефона, приватность, очередь и ответ семьи", async ({ page, browser, request }, info) => {
  test.setTimeout(150000);
  const { url, serviceKey } = getLocalSupabase();
  assertLocal(url);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = randomUUID() + "@meder.test";
  const password = randomUUID();
  const { data: owner } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const ownerId = owner.user!.id;
  const { viewport, userAgent, locale } = info.project.use;
  const guest = await browser.newPage({ viewport, userAgent, locale });
  const other = await browser.newPage({ viewport, userAgent, locale });
  const code = randomUUID();
  const path = "/c/" + code;
  const api = path + "/rescue";
  const text = "У стойки охраны, ТЦ «A & B»";
  const chats = [910000011, 910000012, 910000013];
  try {
    const { data: card } = await admin.from("cards").insert({
      owner_id: ownerId, public_code: code, person_name: "Алихан", summary: "Говорите спокойно.",
      consent_at: new Date().toISOString(),
    }).select("id").single().throwOnError();
    await admin.from("profiles").update({ telegram_chat_id: chats[0] }).eq("id", ownerId).throwOnError();
    await admin.from("telegram_recipients").insert(chats.slice(1).map((chat_id, i) => ({
      owner_id: ownerId, chat_id, label: ["Папа", "Тётя"][i], created_at: new Date(Date.now() + i * 1000).toISOString(),
    }))).throwOnError();

    await page.goto("/login");
    await page.locator("#signin-email").fill(email);
    await page.locator("#signin-password").fill(password);
    await button(page, "Войти").click();
    await expect(page).toHaveURL(/dashboard$/);
    await page.goto("/dashboard/telegram");
    await button(page, "В начало списка · Тётя").click();
    await expect(page.getByText("1. Тётя")).toBeVisible();
    await guest.addInitScript(() => {
      Object.defineProperty(navigator, "geolocation", { value: undefined });
    });
    await guest.goto(path);
    await open(guest);
    await button(guest, "Добавить геопозицию").click();
    await expect(guest.getByText(/Не удалось определить место/)).toBeVisible();
    await guest.getByLabel("Где вы сейчас?").fill(text);
    await expect(button(guest, "Отправить семье")).toBeEnabled();
    await guest.screenshot({ path: info.outputPath("visitor.png"), animations: "disabled" });
    const response = guest.waitForResponse(r => r.url().endsWith(api) && r.request().postDataJSON().command.action === "start");
    const offset = (await telegramRequests(request)).length;
    await button(guest, "Отправить семье").click();
    const res = await response;
    expect(res.status(), await res.text()).toBe(200);
    const original = res.request().postDataJSON();
    const { incident } = await res.json();
    expect(incident.messages).toHaveLength(1);
    expect(incident.session_hash).toBeUndefined();
    expect(incident.messages[0].key).toBeUndefined();
    await expect(guest.getByText("Ждём подтверждения семьи")).toBeVisible();
    await guest.reload();
    await open(guest);
    await expect(guest.getByRole("dialog").getByText(text)).toBeVisible();
    const notifications = async () => (await telegramRequests(request)).slice(offset)
      .filter(entry => String(entry.payload.text).includes("Meder Rescue"));
    await expect.poll(async () => (await notifications()).map(m => m.payload.chat_id)).toEqual([chats[0]]);
    expect((await notifications())[0].payload.text).toContain("A &amp; B");
    const queue = async () => (await admin.from("telegram_outbox").select("*").eq("batch_id", incident.id)
      .order("next_attempt_at").throwOnError()).data!;
    await expect.poll(async () => (await queue()).map(j => j.chat_id)).toEqual([chats[2], chats[1]]);
    const pending = await queue();
    expect(Date.parse(pending[1].next_attempt_at) - Date.parse(pending[0].next_attempt_at)).toBe(120000);
    await admin.from("telegram_outbox").update({ next_attempt_at: new Date(Date.now() - 1000).toISOString() })
      .eq("id", pending[0].id).throwOnError();
    const retry = await guest.request.post(api, { data: original });
    expect((await retry.json()).incident.id).toBe(incident.id);
    await expect.poll(async () => (await notifications()).map(m => m.payload.chat_id)).toEqual([chats[0], chats[2]]);
    expect((await request.post(api, { data: { ...original, token: "invalid" } })).status()).toBe(403);
    expect((await request.post("/api/rescue", { data: { action: "ack", id: incident.id } })).status()).toBe(401);
    await other.goto(path);
    const otherRead = other.waitForResponse(r => r.url().endsWith(api));
    await open(other);
    const otherRes = await otherRead;
    expect(await otherRes.json()).toEqual({ incident: null });
    const wrong = { ...otherRes.request().postDataJSON(), command: {
      action: "reply", id: incident.id, key: "0".repeat(32), text: "wrong session",
    } };
    expect((await other.request.post(api, { data: wrong })).status()).toBe(409);
    await page.goto("/dashboard?rescue=" + incident.id + "#rescue");
    const inbox = page.locator("#rescue");
    await expect(inbox.getByText(text)).toBeVisible();
    await page.screenshot({ path: info.outputPath("family.png") });
    await button(page, "Подтвердить получение").click();
    await expect(button(page, "Подтвердить получение")).toHaveCount(0);
    await expect.poll(async () => (await queue()).length).toBe(0);
    await expect(guest.getByRole("dialog").getByText("Семья подтвердила получение", { exact: true })).toBeVisible({ timeout: 10000 });
    await button(page, "Я выехал").click();
    await expect(inbox.getByRole("status").getByText("Семья уже в пути")).toBeVisible();
    await inbox.getByLabel("Сообщение", { exact: true }).fill("Буду у входа");
    await inbox.getByRole("button", { name: "Отправить", exact: true }).click();
    await expect(guest.getByText("Буду у входа")).toBeVisible({ timeout: 10000 });
    await expect(guest.getByRole("dialog").getByText("Семья уже в пути")).toBeVisible();
    await guest.getByLabel("Сообщение", { exact: true }).fill("Ждём здесь");
    await button(guest, "Отправить").click();
    await expect(inbox.getByText("Ждём здесь")).toBeVisible({ timeout: 10000 });
    await guest.screenshot({ path: info.outputPath("chat.png") });
    await button(page, "Завершить связь").click();
    await button(page, "Завершить связь").click();
    await expect(guest.getByRole("dialog").getByText("Семья завершила связь")).toBeVisible({ timeout: 10000 });
    const closed = await guest.request.post(api, { data: { ...original, command: wrong.command } });
    expect((await closed.json()).error).toBe("closed");

    await other.context().grantPermissions(["geolocation"]);
    await other.context().setGeolocation({ latitude: 43.2, longitude: 76.9 });
    await button(other, "Добавить геопозицию").click();
    await expect(other.getByText("Геопозиция добавлена")).toBeVisible();
    await button(other, "Отправить семье").click();
    await expect(other.getByRole("link", { name: /Открыть карту/ })).toHaveAttribute("href", /43.200000,76.900000/);
    await admin.from("cards").update({ is_active: false }).eq("id", card!.id).throwOnError();
    const check = await admin.from("rescue_incidents").select("id").eq("card_id", card!.id).throwOnError();
    expect(check.data).toEqual([]);
  } finally {
    await guest.close();
    await other.close();
    await admin.auth.admin.deleteUser(ownerId);
  }
});

test("Rescue: повтор не тратит попытку, чужие обращения не закрывают чат", async ({ browser, request }, info) => {
  const { url, serviceKey } = getLocalSupabase();
  assertLocal(url);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: owner } = await admin.auth.admin.createUser({
    email: randomUUID() + "@meder.test", password: randomUUID(), email_confirm: true });
  const ownerId = owner.user!.id;
  const { viewport, userAgent, locale } = info.project.use;
  const guest = await browser.newPage({ viewport, userAgent, locale });
  const code = randomUUID();
  const api = "/c/" + code + "/rescue";
  const chat = 910000021;
  let cardId = "";
  try {
    const { data: card } = await admin.from("cards").insert({
      owner_id: ownerId, public_code: code, person_name: "Алихан", summary: "Говорите спокойно.",
      consent_at: new Date().toISOString(),
    }).select("id").single().throwOnError();
    cardId = card!.id;
    await admin.from("profiles").update({ telegram_chat_id: chat }).eq("id", ownerId).throwOnError();
    // Потолок уведомлений уже исчерпан обращениями с других адресов.
    await admin.from("rate_limit_hits").insert(Array.from({ length: 12 }, () => ({ key: "rescueAlerts:" + cardId }))).throwOnError();
    const offset = (await telegramRequests(request)).length;
    const messages = async () => (await telegramRequests(request)).slice(offset)
      .filter(entry => entry.payload.chat_id === chat && String(entry.payload.text).includes("Meder Rescue"));

    await guest.goto("/c/" + code);
    await open(guest);
    await guest.getByLabel("Где вы сейчас?").fill("У входа");
    const response = guest.waitForResponse(r => r.url().endsWith(api) && r.request().postDataJSON().command.action === "start");
    await button(guest, "Отправить семье").click();
    const res = await response;
    expect(res.status(), await res.text()).toBe(200);
    const { incident } = await res.json();
    expect(incident.queued).toBe(false);
    await expect(guest.getByText(/Уведомления Telegram недоступны/)).toBeVisible();
    await expect.poll(async () => (await messages()).length).toBe(1);
    expect((await messages())[0].payload.text).toContain("слишком много обращений");

    // Больше повторов, чем разрешено новых чатов с одного адреса.
    for (let i = 0; i < 4; i++) {
      const retry = await guest.request.post(api, { data: res.request().postDataJSON() });
      expect(retry.status()).toBe(200);
      expect((await retry.json()).incident.id).toBe(incident.id);
    }
    const { data: spent } = await admin.from("rate_limit_hits").select("key")
      .like("key", "rescue:" + cardId + ":%").throwOnError();
    expect(spent).toHaveLength(1);
    expect(await messages()).toHaveLength(1);
  } finally {
    await guest.close();
    if (cardId) await admin.from("rate_limit_hits").delete().like("key", "%" + cardId + "%");
    await admin.auth.admin.deleteUser(ownerId);
  }
});

test("демо Rescue не отправляет настоящих запросов", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", r => { if (r.url().endsWith("/rescue")) calls.push(r.url()); });
  await page.goto("/demo");
  await open(page);
  await page.getByLabel("Где вы сейчас?").fill("На первом этаже");
  await button(page, "Отправить семье").click();
  await button(page, "Ответить за семью").click();
  await button(page, "Я выехал").click();
  await button(page, "Вернуться к роли прохожего").click();
  await expect(page.getByRole("dialog").getByText("Семья уже в пути")).toBeVisible();
  expect(calls).toEqual([]);
});
