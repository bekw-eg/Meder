import { LOCALES, LOCALE_NAMES } from "@/lib/i18n";
import { setLocale } from "@/lib/i18n/actions";
import { getDict } from "@/lib/i18n/server";

/**
 * Переключатель языка. Обычная форма с кнопками: работает и без JavaScript,
 * читается скринридером («Қазақша, нажата»), кнопки крупные.
 */
export async function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, dict } = await getDict();

  return (
    <form action={setLocale} aria-label={dict.common.language} className={`inline-flex gap-1 ${className}`}>
      {LOCALES.map((code) => (
        <button
          key={code}
          type="submit"
          name="lang"
          value={code}
          lang={code}
          aria-label={LOCALE_NAMES[code]}
          aria-pressed={code === locale}
          className={`min-h-11 min-w-11 rounded-lg px-2.5 text-sm font-bold uppercase ${
            code === locale ? "bg-ink text-white" : "text-ink hover:bg-surface"
          }`}
        >
          {code}
        </button>
      ))}
    </form>
  );
}
