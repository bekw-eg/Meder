import { setLocale } from "@/lib/i18n/actions";
import { getDict } from "@/lib/i18n/server";
import { LanguageSwitcherControl } from "./language-switcher-control";

/**
 * Переключатель языка. Форма с server action работает и без JavaScript,
 * при наличии JS показывает мгновенное состояние загрузки через useFormStatus.
 */
export async function LanguageSwitcher({
  className = "",
  surface = "light",
}: {
  className?: string;
  surface?: "light" | "dark";
}) {
  const { locale, dict } = await getDict();

  return (
    <LanguageSwitcherControl
      locale={locale}
      label={dict.common.language}
      action={setLocale}
      className={className}
      surface={surface}
    />
  );
}
