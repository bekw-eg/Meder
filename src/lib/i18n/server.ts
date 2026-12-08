import "server-only";

import { cookies, headers } from "next/headers";
import { cache } from "react";
import { getDictionary } from "./dictionaries";
import { LOCALE_COOKIE, pickLocale, type Locale } from "./index";
import { ownerTranslator } from "./owner-text";

/** Язык текущего запроса: cookie → Accept-Language → русский. */
export const getLocale = cache(async (): Promise<Locale> => {
  const [store, hdrs] = await Promise.all([cookies(), headers()]);
  return pickLocale(store.get(LOCALE_COOKIE)?.value, hdrs.get("accept-language"));
});

export async function getDict() {
  const locale = await getLocale();
  return { locale, dict: getDictionary(locale) };
}

export async function getOwnerTranslator() {
  return ownerTranslator(await getLocale());
}
