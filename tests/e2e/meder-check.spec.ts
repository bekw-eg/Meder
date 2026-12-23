import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";
import { telegramReplies, telegramRequests } from "./helpers";
import { hashPin } from "../../src/lib/pin";

test("Meder Check проверяет новое открытие и подтверждение Telegram", async ({ page, browser, request }, info) => {
  test.setTimeout(150_000);
  const { url, serviceKey, anonKey } = getLocalSupabase();
  assertLocal(url);
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, serviceKey, options);
  const email = `check-${randomUUID()}@meder.test`;
  const password = randomUUID();
  const { data: owner } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const userId = owner.user!.id;
  const code = randomUUID();
  const guest = await browser.newPage({ userAgent: info.project.use.userAgent, locale: "ru-RU" });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  try {
    const { data } = await admin.from("cards").insert({
      owner_id: userId, public_code: code, person_name: "Алихан", summary: "Говорите спокойно.",
      consent_at: new Date().toISOString(), medic_access: "pin", pin_hash: await hashPin("246813"),
    }).select("id").single().throwOnError();
    const id = data!.id;
    await admin.from("contacts").insert({ card_id: id, name: "Алия", phone: "+7 700 000 00 01", priority: 1 }).throwOnError();
    await admin.from("scan_log").insert({ card_id: id, via: "qr", access_level: "public" }).throwOnError();
    await page.goto("/login");
    await page.locator("#signin-email").fill(email);
    await page.locator("#signin-password").fill(password);
    await button("Войти").click();
    await page.locator(".card-readiness").click();
    await expect(page.getByText("Сверьте данные карточки")).toBeVisible();
    await page.screenshot({ path: info.outputPath("details.png"), fullPage: true });
    const [preview] = await Promise.all([page.waitForEvent("popup"), page.getByText("Как видят по QR").click()]);
    await preview.waitForLoadState();
    await preview.close();
    await page.getByRole("checkbox").check();
    await button("Перейти к проверке QR").click();
    await expect(button("Перейти к уведомлениям")).toBeDisabled();
    await button("Проверить открытие").click();
    await expect(page.getByText(/Нового открытия пока нет/)).toBeVisible();
    const client = createClient(url, anonKey, options);
    const login = await client.auth.signInWithPassword({ email, password });
    expect(login.data.user?.id).toBe(userId);
    expect((await client.from("card_checks").select("card_id").throwOnError()).data).toEqual([{ card_id: id }]);
    expect((await client.from("card_checks").update({ telegram: "sent" }).eq("card_id", id)).error).toBeTruthy();
    const otherEmail = `other-${randomUUID()}@meder.test`;
    const other = await admin.auth.admin.createUser({ email: otherEmail, password, email_confirm: true });
    try {
      const otherLogin = await client.auth.signInWithPassword({ email: otherEmail, password });
      expect(otherLogin.data.user?.id).toBe(other.data.user!.id);
      expect((await client.from("card_checks").select("card_id").throwOnError()).data).toEqual([]);
    } finally {
      await admin.auth.admin.deleteUser(other.data.user!.id);
    }
    await guest.goto("/c/" + code);
    await expect(guest.locator('a[href^="tel:"]').filter({ hasText: "Алия" }).first()).toBeVisible();
    await guest.getByRole("button", { name: "Я медик — ввести код" }).click();
    await guest.getByLabel("Код медика").fill("246813");
    await guest.getByRole("button", { name: "Открыть медицинские данные" }).click();
    await expect(guest.getByRole("heading", { name: "Данные для медика" })).toBeVisible();
    await button("Проверить открытие").click();
    await expect(page.getByText(/Новое открытие по QR/)).toBeVisible();
    await page.screenshot({ path: info.outputPath("scan.png"), fullPage: true });
    for (const box of await page.getByRole("checkbox").all()) await box.check();
    await button("Перейти к уведомлениям").click();
    await button("Завершить без Telegram").click();
    await expect(page.getByText("Проверено без Telegram")).toBeVisible();
    await admin.from("profiles").update({ telegram_chat_id: 990000099 }).eq("id", userId).throwOnError();
    await page.reload();
    const before = (await telegramRequests(request)).length;
    // Две вкладки отправляют тест одновременно, Telegram отвечает медленно: сообщение должно быть одно.
    await telegramReplies(request, 990000099, [{ delay: 1500 }]);
    const tab = await page.context().newPage();
    await tab.goto(page.url());
    const send = tab.getByRole("button", { name: "Отправить тестовое сообщение", exact: true });
    await expect(send).toBeVisible();
    await Promise.all([button("Отправить тестовое сообщение").click(), send.click()]);
    await expect.poll(async () => (await admin.from("card_checks").select("telegram").eq("card_id", id).single()).data?.telegram).toBe("sent");
    await tab.close();
    await page.reload();
    await button("Нет, не пришло").click();
    await expect(page.getByText(/Получение не подтверждено/)).toBeVisible();
    await button("Повторить отправку").click();
    await button("Да, сообщение пришло").click();
    await expect(page.getByText("Проверка пройдена")).toBeVisible();
    await page.getByRole("link", { name: "Настроить напоминание о проверке" }).click();
    await expect(page.locator("#check-interval")).toBeVisible();
    expect((await telegramRequests(request)).slice(before).filter(r => r.payload.chat_id === 990000099)).toHaveLength(2);
    await page.goto("/dashboard");
    await expect(page.locator(".card-readiness")).toContainText("Проверка пройдена");
    await admin.from("cards").update({ public_code: randomUUID() }).eq("id", id).throwOnError();
    await page.locator(".card-readiness").click();
    await expect(page.getByText(/Данные изменились/)).toBeVisible();
    for (const [value, heading] of [["kk", "Карта мәліметтерін тексеріңіз"], ["en", "Review card details"]]) {
      await page.context().addCookies([{ name: "meder_lang", value, url: page.url() }]);
      await page.reload();
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
  } finally {
    await guest.close();
    await admin.auth.admin.deleteUser(userId);
  }
});
