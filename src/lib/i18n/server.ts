import "server-only";

import { cookies, headers } from "next/headers";
import { getDictionary } from "./dictionaries";
import { LOCALE_COOKIE, pickLocale, type Locale } from "./index";

/** Язык текущего запроса: cookie → Accept-Language → русский. */
export async function getLocale(): Promise<Locale> {
  const [store, hdrs] = await Promise.all([cookies(), headers()]);
  return pickLocale(store.get(LOCALE_COOKIE)?.value, hdrs.get("accept-language"));
}

export async function getDict() {
  const locale = await getLocale();
  return { locale, dict: getDictionary(locale) };
}
