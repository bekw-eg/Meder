import { expect, test } from "@playwright/test";
import { DEMO, resetDemoState } from "./helpers";

test("звонок и отправка геопозиции видны сразу и после прокрутки на трёх языках", async ({ page, context, baseURL }) => {
  await resetDemoState();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const lang of ["ru", "kk", "en"]) {
    await context.addCookies([{ url: baseURL!, name: "meder_lang", value: lang }]);
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto(`/c/${DEMO.code}`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    const call = page.locator('a[href="tel:+77000000001"]');
    const location = page.locator('button[aria-describedby="location-hint"]');
    await expect(page.locator("h1")).toBeInViewport({ ratio: 1 });
    for (const [width, height] of [[360,640], [375,812], [390,844], [414,896], [844,390]]) {
      await page.setViewportSize({ width, height });
      await expect(call).toBeInViewport({ ratio: 1 });
      await expect(location).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      for (const action of [call, location]) {
        expect(await action.evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
        expect(await action.locator("span").evaluate((el) =>
          el.clientHeight / parseFloat(getComputedStyle(el).lineHeight))).toBeLessThanOrEqual(2.1);
      }
    }
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(call).toBeInViewport({ ratio: 1 });
  }
});
