import { setLocale } from "@/lib/i18n/actions";
import { getDict } from "@/lib/i18n/server";
import { LanguageSwitcherControl } from "./language-switcher-control";

export async function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, dict } = await getDict();
  return <LanguageSwitcherControl locale={locale} label={dict.common.language} action={setLocale} className={className} />;
}
