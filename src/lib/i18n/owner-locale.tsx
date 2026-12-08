"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_LOCALE, type Locale } from "./index";
import { ownerTranslator } from "./owner-text";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function OwnerLocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useOwnerTranslator() {
  return ownerTranslator(useOwnerLocale());
}

export function useOwnerLocale() {
  return useContext(LocaleContext);
}
