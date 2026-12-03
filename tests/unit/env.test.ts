import { describe, expect, it } from "vitest";
import { siteUrl } from "@/lib/env";

describe("адрес сайта для QR и NFC", () => {
  it("берёт NEXT_PUBLIC_SITE_URL без завершающего слэша", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://meder.kz/", VERCEL_ENV: "production" })).toBe("https://meder.kz");
  });

  it("в продакшене без адреса — ошибка, а не тихий localhost", () => {
    expect(() => siteUrl({ VERCEL_ENV: "production", VERCEL_URL: "meder-abc.vercel.app" })).toThrow(
      /NEXT_PUBLIC_SITE_URL/,
    );
  });

  it("превью Vercel — адрес деплоя, локально — localhost", () => {
    expect(siteUrl({ VERCEL_ENV: "preview", VERCEL_URL: "meder-abc.vercel.app" })).toBe("https://meder-abc.vercel.app");
    expect(siteUrl({})).toBe("http://localhost:3000");
  });
});
