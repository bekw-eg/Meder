/**
 * Время в часовом поясе Астаны. С 1 марта 2024 года весь Казахстан живёт
 * по UTC+5. Используем фиксированный пояс Etc/GMT-5 (знак в названии
 * инвертирован стандартом IANA), чтобы не зависеть от версии tzdata.
 */
const astanaFormat = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Etc/GMT-5",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatAstana(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return astanaFormat.format(date).replace(",", "");
}

/** Момент «days суток назад» в ISO — для фильтров «за последние N дней». */
export function isoDaysAgo(days: number, now: number = Date.now()): string {
  return new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
}
