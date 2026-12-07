import "server-only";

import { createHmac } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Лимиты публичных роутов карточки. Счётчик атомарный, в базе
 * (функция rate_limit_hit). Окна и пороги собраны здесь, чтобы их было видно
 * одним списком.
 */
export const LIMITS = {
  /** Новые открытия карточки с одного клиента (повторы за 30 с не считаются). */
  scan: { max: 12, windowS: 10 * 60 },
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
 * восстановить адрес, а записи в базе живут не больше суток.
 */
export function clientKey(headers: Headers, secret = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""): string {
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
