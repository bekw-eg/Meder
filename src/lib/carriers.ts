import type { ownerTranslator } from "@/lib/i18n/owner-text";

export function carrierName(kind: string, label: string | null | undefined, t: ReturnType<typeof ownerTranslator>) {
  if (kind === "main") return t("Основная наклейка");
  if (kind === "bracelet") return t("Браслет");
  return label || "Meder ID";
}

export function mainActive(card: { is_active: boolean; card_carriers: { kind: string; enabled: boolean }[] }) {
  return card.is_active && card.card_carriers.some(item => item.kind === "main" && item.enabled);
}

export function findCarrier<T extends { id: string; kind: string }>(
  carriers: T[], requested: string | string[] | undefined,
) {
  // Never silently print another sticker for a missing or invalid identifier.
  return requested === undefined ? carriers.find(item => item.kind === "main")
    : carriers.find(item => item.id === requested);
}

export type CarrierOperation = "create" | "rename" | "enable" | "disable" | "reissue" | "delete";
