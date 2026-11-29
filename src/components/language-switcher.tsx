import { LOCALES, LOCALE_NAMES } from "@/lib/i18n";
import { setLocale } from "@/lib/i18n/actions";
import { getDict } from "@/lib/i18n/server";

/**
 * Переключатель языка. Обычная форма с кнопками: работает и без JavaScript,
 * читается скринридером («Қазақша, нажата»), кнопки крупные.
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
    <form action={setLocale} aria-label={dict.common.language} className={`inline-flex flex-wrap gap-2 ${className}`}>
      {LOCALES.map((code) => {
        const active = code === locale;
        const toneClass =
          surface === "dark"
            ? active
              ? "sticker-btn-lime min-h-10 min-w-11 px-3 py-1.5 text-xs font-extrabold uppercase"
              : "sticker-btn-dark-nav min-h-10 min-w-11 px-3 py-1.5 text-xs font-extrabold uppercase"
            : active
              ? "sticker-btn-ink min-h-10 min-w-11 px-3 py-1.5 text-xs font-extrabold uppercase"
              : "sticker-btn-secondary min-h-10 min-w-11 px-3 py-1.5 text-xs font-extrabold uppercase";

        return (
          <button
            key={code}
            type="submit"
            name="lang"
            value={code}
            lang={code}
            aria-label={LOCALE_NAMES[code]}
            aria-pressed={active}
            className={`sticker-btn ${toneClass}`}
          >
            {code}
          </button>
        );
      })}
    </form>
  );
}
