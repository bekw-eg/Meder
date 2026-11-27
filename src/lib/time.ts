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
