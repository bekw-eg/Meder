/**
 * Форматирование и валидация телефонных номеров.
 *
 * Основной сценарий — Казахстан (+7 (7XX) XXX-XX-XX и местный ввод через 8...),
 * с поддержкой международных номеров (+998, +996, +1 и т.д., 10–15 цифр).
 * Разделители ставятся только ПЕРЕД следующей введённой цифрой, чтобы клавиша
 * Backspace никогда не застревала на скобках и дефисах.
 */

const DB_PHONE_CHARS = /^\+?[0-9][0-9 ()-]{4,22}$/;

/** 10 цифр после +7 → "+7 (777) 123-45-67" (по мере ввода, без висящих скобок). */
export function formatPlusSevenSubscriber(subscriberDigits: string): string {
  const s = subscriberDigits.replace(/\D/g, "").slice(0, 10);
  if (s.length === 0) return "+7";
  if (s.length <= 3) return `+7 (${s}`;
  if (s.length <= 6) return `+7 (${s.slice(0, 3)}) ${s.slice(3)}`;
  if (s.length <= 8) return `+7 (${s.slice(0, 3)}) ${s.slice(3, 6)}-${s.slice(6)}`;
  return `+7 (${s.slice(0, 3)}) ${s.slice(3, 6)}-${s.slice(6, 8)}-${s.slice(8, 10)}`;
}

/** Группировка международного номера не на +7 (до 15 цифр, проходит CHECK БД до 24 символов). */
function formatInternationalDigits(digits: string): string {
  const d = digits.replace(/\D/g, "").slice(0, 15);
  if (d.length === 0) return "+";
  const parts: string[] = [];
  for (let i = 0; i < d.length; i += 3) {
    parts.push(d.slice(i, i + 3));
  }
  return `+${parts.join(" ")}`;
}

/**
 * Лишние цифры остаются на виду, и validatePhone() просит их убрать. Если их
 * молча отрезать, «+7» и набранный следом «7 700 000 00 01» превращаются в
 * правильный на вид, но чужой номер +7 (770) 000-00-00.
 */
function formatPlusSeven(digits: string): string {
  return formatPlusSevenSubscriber(digits.slice(1)) + digits.slice(11, 15);
}

/** Форматирование при обычном вводе с клавиатуры. */
export function formatPhoneInput(raw: string): string {
  // Поле само подставляет «+7». Если поверх набрали или подставили номер целиком
  // («+7+7 700…», «+7+998…»), верен второй «+».
  const trimmed = raw.trimStart().replace(/^\+7\s*(?=\+)/, "");
  if (trimmed === "") return "";
  if (trimmed === "+") return "+";

  const hasPlus = trimmed.startsWith("+");
  const d = trimmed.replace(/\D/g, "");
  if (d === "") return hasPlus ? "+" : "";

  if (hasPlus) {
    if (d.startsWith("7")) {
      // Если было предзаполнено "+7 " и пользователь по привычке набрал 11 цифр с восьмёрки (8777...)
      if (d.length === 12 && d.startsWith("78")) {
        return formatPlusSevenSubscriber(d.slice(2, 12));
      }
      return formatPlusSeven(d);
    }
    return formatInternationalDigits(d);
  }

  // Ввод без «+»: 8... или 7... переводим в +7 (...)
  if (d.startsWith("8") || d.startsWith("7")) {
    return formatPlusSeven(d);
  }

  return formatInternationalDigits(d);
}

/**
 * Форматирование при вставке из буфера обмена (onPaste):
 * понимает и "+7 777 777 72 17", и "8 (777) 777-72-17", и 10 цифр без кода страны "7777777217".
 */
export function formatPastedPhone(pasted: string): string {
  const trimmed = pasted.trim();
  const hasPlus = trimmed.startsWith("+");
  const d = trimmed.replace(/\D/g, "");

  if (!hasPlus && d.length === 10 && d.startsWith("7")) {
    return formatPlusSevenSubscriber(d);
  }
  return formatPhoneInput(trimmed);
}

function isPlusSevenZone(value: string, digits: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith("+7")) return true;
  if (!trimmed.startsWith("+") && (digits.startsWith("7") || digits.startsWith("8"))) return true;
  return false;
}

/** Текст ошибки валидации телефона или null, если номер корректен. */
export function validatePhone(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed === "+" || trimmed === "+7") {
    return "Укажите номер телефона, например +7 (777) 000-00-00";
  }

  const d = trimmed.replace(/\D/g, "");

  if (isPlusSevenZone(trimmed, d)) {
    if (d.length < 11) {
      const left = 11 - d.length;
      const word = left === 1 ? "цифру" : left >= 2 && left <= 4 ? "цифры" : "цифр";
      return `Не хватает номера: допишите ещё ${left} ${word} — формат +7 (777) 000-00-00`;
    }
    if (d.length > 11) {
      return "В номере +7 должно быть 11 цифр";
    }
    const normalized = formatPlusSevenSubscriber(d.slice(1));
    return DB_PHONE_CHARS.test(normalized) ? null : "Некорректный формат телефона";
  }

  if (d.length < 10 || d.length > 15) {
    return "Введите полный международный номер с кодом страны (10–15 цифр)";
  }
  if (!DB_PHONE_CHARS.test(trimmed)) {
    return "Телефон: цифры, пробелы, скобки, дефис и + в начале";
  }
  return null;
}

/** Приводит валидный номер к единому аккуратному виду перед сохранением в БД. */
export function normalizePhoneForSave(value: string): string {
  const trimmed = value.trim();
  const d = trimmed.replace(/\D/g, "");
  if (isPlusSevenZone(trimmed, d) && d.length === 11) {
    return formatPlusSevenSubscriber(d.slice(1));
  }
  return formatPhoneInput(trimmed);
}
