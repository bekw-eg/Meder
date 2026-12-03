/**
 * Коммуникатор с картинками: человек, который почти не говорит, показывает
 * пальцем, что ему нужно. Набор фиксированный, владелец выбирает, какие
 * картинки показать. Порядок на экране — всегда этот.
 */
export const COMMUNICATOR_ITEMS = [
  "pain",
  "drink",
  "toilet",
  "home",
  "parent",
  "loud",
  "exit",
  "scared",
  "tired",
  "yes",
  "no",
  "wait",
  "help",
] as const;

export type CommunicatorItem = (typeof COMMUNICATOR_ITEMS)[number];

export function isCommunicatorItem(value: unknown): value is CommunicatorItem {
  return typeof value === "string" && (COMMUNICATOR_ITEMS as readonly string[]).includes(value);
}

/** Из БД или формы: только известные значения, без повторов, в каноническом порядке. */
export function normalizeCommunicator(values: readonly unknown[] | null | undefined): CommunicatorItem[] {
  const chosen = new Set((values ?? []).filter(isCommunicatorItem));
  return COMMUNICATOR_ITEMS.filter((item) => chosen.has(item));
}
