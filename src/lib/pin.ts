import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";

/**
 * ПИН-код медика. Храним только хэш scrypt с солью.
 * Формат: scrypt$N$r$p$<соль base64url>$<хэш base64url>
 */

const N = 16384;
const R = 8;
const P = 1;
const KEY_LEN = 32;
const SALT_LEN = 16;

/** Какие ПИН принимаются при вводе: 4–8 цифр, чтобы старые 4-значные ПИН работали. */
export const PIN_PATTERN = /^[0-9]{4,8}$/;
/**
 * Новый ПИН — от 6 цифр. 4 цифры (10 000 вариантов) при общем лимите на
 * карточку перебирались за недели; 6 цифр при PIN_DAILY_MAX — за десятки лет.
 */
export const NEW_PIN_PATTERN = /^[0-9]{6,8}$/;
/** Попыток ПИН на карточку за сутки от всех клиентов. */
export const PIN_DAILY_MAX = 30;
/** С какой попытки за сутки предупреждать владельца о подборе. */
export const PIN_ALERT_AFTER = 5;

export function isValidPin(pin: string): boolean {
  return PIN_PATTERN.test(pin);
}

function scrypt(
  password: string,
  salt: Buffer,
  keyLen: number,
  opts: { N: number; r: number; p: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCb(password, salt, keyLen, { ...opts, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

export async function hashPin(pin: string): Promise<string> {
  if (!isValidPin(pin)) {
    throw new Error("ПИН должен состоять из 4–8 цифр");
  }
  const salt = randomBytes(SALT_LEN);
  const key = await scrypt(pin, salt, KEY_LEN, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64url"), key.toString("base64url")].join("$");
}

/**
 * Предельная стоимость проверки. Владелец может записать pin_hash напрямую через
 * API, и без предела чужой хэш с завышенными параметрами занимал бы сервер.
 */
const MAX_COST = 4 * N * R * P;

/** Пустышка, чтобы проверка без сохранённого ПИН занимала столько же времени. */
const DUMMY_HASH =
  "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

/**
 * Сравнение в постоянное время. Если хэша нет (ПИН не задан),
 * всё равно считаем scrypt и возвращаем false — по времени ответа
 * нельзя понять, задан ли ПИН.
 */
export async function verifyPin(pin: string, stored: string | null | undefined): Promise<boolean> {
  const hasStored = typeof stored === "string" && stored.length > 0;
  const parts = (hasStored ? stored : DUMMY_HASH).split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }
  const [, nStr, rStr, pStr, saltB64, keyB64] = parts;
  const n = Number(nStr);
  const r = Number(rStr);
  const p = Number(pStr);
  if (![n, r, p].every(Number.isInteger) || Math.min(n, r, p) < 1 || n * r * p > MAX_COST) {
    return false;
  }
  const salt = Buffer.from(saltB64, "base64url");
  const expected = Buffer.from(keyB64, "base64url");
  if (expected.length === 0) {
    return false;
  }
  // Неправильный формат ПИН тоже прогоняем через scrypt, чтобы не было разницы во времени.
  const candidate = isValidPin(pin) ? pin : `invalid:${pin.slice(0, 16)}`;
  const actual = await scrypt(candidate, salt, expected.length, { N: n, r, p });
  const equal = timingSafeEqual(actual, expected);
  return hasStored && isValidPin(pin) && equal;
}
