import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { assertLocal, getLocalSupabase } from "../../scripts/local-supabase.mjs";

const STALE = "Данные уже изменились в другой вкладке.";

test("браслет, NFC и печать: старая вкладка, честный журнал и лист A4", async ({ page, browser }, info) => {
  test.setTimeout(150_000);
  const { url, serviceKey } = getLocalSupabase();
  assertLocal(url);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = randomUUID() + "@meder.test";
  const password = randomUUID();
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const owner = data.user!.id;
  const { viewport, userAgent, locale } = info.project.use;
  const guest = await browser.newPage({ viewport, userAgent, locale });
  const button = (on: Page, name: string) => on.getByRole("button", { name, exact: true });

  try {
    const { data: created } = await admin.from("cards").insert({
      owner_id: owner, person_name: "Александра", public_code: randomUUID(), consent_at: new Date().toISOString(),
    }).select("id").single().throwOnError();
    const id = created!.id as string;
    await admin.from("contacts").insert({ card_id: id, name: "Мама", relation: "мама", phone: "+77000000001", priority: 1 }).throwOnError();
    const read = async () => (await admin.from("cards").select("public_code, bracelet_code, bracelet_lost_since")
      .eq("id", id).single().throwOnError()).data!;
    const first = await read();
    const qr = `/dashboard/cards/${id}/qr`;

    // Первая попытка защитить метку срывается, вторая проходит.
    await page.addInitScript(() => {
      let locks = 0;
      Object.defineProperty(window, "NDEFReader", { value: class {
        async write() {}
        async makeReadOnly() { if (!locks++) throw new DOMException("gone", "NetworkError"); }
      } });
    });
    await page.goto("/login");
    await page.locator("#signin-email").fill(email);
    await page.locator("#signin-password").fill(password);
    await button(page, "Войти").click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 30_000 });

    await test.step("печать: 12 наклеек с именем и номером помещаются на один лист", async () => {
      for (const lang of ["bilingual", "ru", "kk"]) {
        await page.goto(`${qr}?layout=sheet&name=1&phone=0&lang=${lang}`);
        await expect(page.locator(".print-area .grid > div")).toHaveCount(12);
        const pdf = await page.pdf({ preferCSSPageSize: true, path: info.outputPath(`sheet-${lang}.pdf`) });
        expect.soft(pdf.toString("latin1").match(/\/Type \/Page\b(?!s)/g), lang).toHaveLength(1);
      }
      for (const width of [320, 360, 640, 660, 800, 810]) {
        await page.setViewportSize({ width, height: 740 });
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px`).toBeLessThanOrEqual(0);
      }
      await page.setViewportSize({ width: 360, height: 740 });
      await page.locator(".print-area").screenshot({ path: info.outputPath("sheet.png") });
    });

    await test.step("NFC: сорванная защита метки объясняется и повторяется", async () => {
      await page.goto(qr);
      await button(page, "Записать на NFC-метку").click();
      await button(page, "Защитить от перезаписи…").click();
      await button(page, "Да, защитить метку").click();
      await expect.soft(page.getByText("Метка не защищена.", { exact: false })).toBeVisible();
      if (await button(page, "Защитить от перезаписи…").isVisible()) {
        await button(page, "Защитить от перезаписи…").click();
        await button(page, "Да, защитить метку").click();
        await expect(page.getByText("Метка защищена от перезаписи.")).toBeVisible();
      }
    });

    const stale = await page.context().newPage();
    const openStale = async () => {
      await stale.goto(qr);
      await expect(button(stale, "Перевыпустить QR…")).toBeVisible();
    };
    const settled = () => expect.soft(stale.getByText(STALE, { exact: false })).toBeVisible();

    await test.step("старая вкладка не открывает заблокированный браслет ещё на 30 минут", async () => {
      await openStale();
      await page.goto(qr);
      await button(page, "Браслет потерян…").click();
      await button(page, "Да, браслет потерян").click();
      await expect(page).toHaveURL(/done=braceletLost/);
      const lost = new Date(Date.now() - 31 * 60_000).toISOString();
      await admin.from("cards").update({ bracelet_lost_since: lost }).eq("id", id).throwOnError();
      await button(stale, "Браслет потерян…").click();
      await button(stale, "Да, браслет потерян").click();
      await expect(stale).toHaveURL(/done=/);
      await settled();
      expect.soft(new Date((await read()).bracelet_lost_since!).toISOString()).toBe(lost);
    });

    await test.step("заглушка: QR браслета пишется в журнал как QR, без Telegram нет обещаний", async () => {
      await admin.from("cards").update({ bracelet_lost_since: new Date(Date.now() - 31 * 60_000).toISOString() }).eq("id", id).throwOnError();
      await guest.goto(`/c/${first.bracelet_code}?src=qr`);
      await expect(guest.getByRole("heading", { name: "Браслет потерян" })).toBeVisible();
      await expect.soft(guest.getByText("Владелец получит уведомление")).toHaveCount(0);
      const { data: log } = await admin.from("scan_log").select("via, carrier_kind").eq("card_id", id).throwOnError();
      expect.soft(log).toEqual([{ via: "qr", carrier_kind: "bracelet" }]);
      await page.goto(qr);
      await expect.soft(page.getByText("Telegram не подключён, поэтому касания видны только в журнале.", { exact: false })).toBeVisible();
      await page.getByText("Подробнее о браслете").click();
      const row = page.locator("dl > div").filter({ hasText: "Касаний после потери" });
      await expect.soft(row.locator("dd")).toHaveText("1");
      // Ссылка потерянного браслета не открывает карточку: на новую метку её не пишем.
      await expect.soft(button(page, "Записать на NFC-метку")).toHaveCount(0);
      await page.screenshot({ path: info.outputPath("blocked.png"), fullPage: true, animations: "disabled" });
    });

    await test.step("старая вкладка не меняет только что выпущенные коды", async () => {
      await admin.from("cards").update({ bracelet_lost_since: null }).eq("id", id).throwOnError();
      await openStale();
      await page.goto(qr);
      await button(page, "Перевыпустить QR…").click();
      await button(page, "Да, новый код").click();
      await expect(page).toHaveURL(/done=reissued/);
      const main = (await read()).public_code;
      expect(main).not.toBe(first.public_code);
      await button(stale, "Перевыпустить QR…").click();
      await button(stale, "Да, новый код").click();
      await expect(stale).toHaveURL(/done=/);
      await settled();
      expect.soft((await read()).public_code).toBe(main);

      await openStale();
      await page.goto(qr);
      for (const tab of [page, stale]) {
        await tab.getByText("Подробнее о браслете").click();
        await button(tab, "Выпустить новый код браслета…").click();
      }
      await button(page, "Да, новый код").click();
      await expect(page).toHaveURL(/done=braceletReissued/);
      const band = (await read()).bracelet_code;
      expect(band).not.toBe(first.bracelet_code);
      await button(stale, "Да, новый код").click();
      await expect(stale).toHaveURL(/done=/);
      await settled();
      expect.soft((await read()).bracelet_code).toBe(band);
    });

    await test.step("отключённый браслет не открывается и по метке старого образца", async () => {
      const now = await read();
      await guest.goto(`/c/${now.public_code}?src=nfc`);
      await expect(guest.getByRole("heading", { level: 1 })).toContainText("Александра");
      await admin.from("card_carriers").update({ enabled: false }).eq("card_id", id).eq("kind", "bracelet").throwOnError();
      expect.soft((await guest.goto(`/c/${now.public_code}?src=nfc`))?.status()).toBe(404);
      expect((await guest.goto(`/c/${now.public_code}`))?.status()).toBe(200);
    });
  } finally {
    await guest.close();
    await admin.auth.admin.deleteUser(owner);
  }
});
