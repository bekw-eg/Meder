import "server-only";

import { createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Лимиты публичных роутов карточки. Счётчик атомарный, в базе
 * (функция rate_limit_hit). Лимит записи новых открытий применяется внутри
 * record_card_scan после проверки повтора браузера.
 */
export const LIMITS = {
  familyInvite: { max: 20, windowS: 3600 },
  /** Новые чаты Rescue с одного клиента. */
  rescue: { max: 3, windowS: 30 * 60 },
  /** Чаты Rescue по карточке с уведомлением в Telegram: дальше — одно предупреждение, чат открывается без него. */
  rescueAlerts: { max: 12, windowS: 30 * 60 },
  /** Предельное число новых чатов Rescue на карточку: защита базы и кабинета от переполнения. */
  rescueCard: { max: 60, windowS: 30 * 60 },
  /** «Я медик» в экстренном режиме с одного клиента. */
  emergency: { max: 6, windowS: 10 * 60 },
  /** Отметки звонков с одного клиента. */
  call: { max: 6, windowS: 10 * 60 },
  /** События таймера приступа с одного клиента. */
  seizure: { max: 20, windowS: 10 * 60 },
  /** Геопозиция с одного клиента. */
  location: { max: 3, windowS: 10 * 60 },
  /** Геопозиция по карточке от всех клиентов вместе. */
  locationCard: { max: 20, windowS: 10 * 60 },
  /** Срочные уведомления по карточке: дальше — одно сообщение «слишком много» и тишина. */
  urgentCard: { max: 30, windowS: 60 * 60 },
  /**
   * Доля одного клиента в потолке urgentCard: один человек (один адрес) не
   * может в одиночку исчерпать срочные тревоги карточки и заглушить настоящую.
   */
  urgentClient: { max: 8, windowS: 60 * 60 },
  /**
   * Уведомления об открытии медданных (экстренный доступ и ПИН) — свой потолок.
   * В общем их можно было заглушить: израсходовать свою долю событиями таймера
   * и звонков, а затем открыть медданные без сообщения владельцу.
   */
  medicalCard: { max: 30, windowS: 60 * 60 },
  /** Ввод ПИН с одного клиента. Общий потолок по карточке — try_pin_attempt (сутки). */
  pin: { max: 5, windowS: 15 * 60 },
  /** Предупреждение владельцу о неверных ПИН — не чаще раза в час на карточку. */
  pinAlert: { max: 1, windowS: 60 * 60 },
  /** Команде об открытиях потерянного браслета — не больше трёх в час на карточку. */
  braceletTeam: { max: 3, windowS: 60 * 60 },
  /** Предупреждение команде о сбое очереди — не чаще раза в час. */
  teamAlert: { max: 1, windowS: 60 * 60 },
} as const;

export type LimitName = keyof typeof LIMITS;

/** allowed — можно; first_over — первая попытка сверх лимита; limited — дальше. */
export type RateResult = "allowed" | "first_over" | "limited";

/** IP клиента. На Vercel заголовки ставит сама платформа, клиент их не подменит. */
export function clientIp(headers: Headers): string {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/**
 * Ключ клиента без IP: HMAC от адреса с серверным секретом. По ключу нельзя
 * восстановить адрес без секрета. Записи старше суток удаляются при части
 * обращений к счётчику.
 */
export function clientKey(
  headers: Headers,
  secret = process.env.RATE_LIMIT_HMAC_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "",
): string {
  return createHmac("sha256", `meder-rate:${secret}`).update(clientIp(headers)).digest("base64url").slice(0, 22);
}

export function rateResult(attempt: number, max: number): RateResult {
  if (attempt <= max) return "allowed";
  return attempt === max + 1 ? "first_over" : "limited";
}

/**
 * Засчитать попытку. При ошибке базы пропускаем (fail open): лимит защищает от
 * злоупотреблений, но не должен мешать человеку рядом получить помощь.
 */
export async function hitLimit(name: LimitName, ...parts: string[]): Promise<RateResult> {
  const { max, windowS } = LIMITS[name];
  try {
    const { data, error } = await createAdminClient().rpc("rate_limit_hit", {
      p_key: [name, ...parts].join(":"),
      p_max: max,
      p_window_s: windowS,
    });
    if (error) throw error;
    return rateResult(Number(data), max);
  } catch (err) {
    console.error("[rate-limit] check failed", err instanceof Error ? err.message : err);
    return "allowed";
  }
}

/**
 * Как hitLimit, но при ошибке базы запрещает (fail closed). Для ПИН-кода:
 * лучше временно не пустить медика по ПИН, чем снять защиту от перебора.
 */
export async function hitLimitStrict(name: LimitName, ...parts: string[]): Promise<RateResult | "error"> {
  const { max, windowS } = LIMITS[name];
  try {
    const { data, error } = await createAdminClient().rpc("rate_limit_hit", {
      p_key: [name, ...parts].join(":"),
      p_max: max,
      p_window_s: windowS,
    });
    if (error) throw error;
    return rateResult(Number(data), max);
  } catch (err) {
    console.error("[rate-limit] strict check failed", err instanceof Error ? err.message : err);
    return "error";
  }
}

/**
 * Вернуть попытку, списанную hitLimit, если действие не выполнилось по вине
 * сервера (например, 503 при записи). Вызывать только после ответа "allowed":
 * попытки сверх лимита не записываются, возвращать нечего. Ошибку возврата
 * только логируем: в худшем случае попытка останется списанной.
 */
export async function refundLimit(name: LimitName, ...parts: string[]): Promise<void> {
  try {
    const { error } = await createAdminClient().rpc("rate_limit_refund", {
      p_key: [name, ...parts].join(":"),
    });
    if (error) throw error;
  } catch (err) {
    console.error("[rate-limit] refund failed", err instanceof Error ? err.message : err);
  }
}
