import { notFound } from "next/navigation";
import { ButtonLink, Alert } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { braceletState } from "@/lib/bracelet";
import { getOwnerTranslator } from "@/lib/i18n/server";
import { getOwnCardForQr } from "@/lib/owner-cards";
import { formatAstana } from "@/lib/time";
import { CarrierManager } from "./manager";

export const metadata = { title: "Meder ID" };

export default async function CarrierPage({ params }: PageProps<"/dashboard/cards/[id]/ids">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const [card, t, activity] = await Promise.all([
    getOwnCardForQr(id), getOwnerTranslator(), supabase.rpc("carrier_activity", { p_card: id }),
  ]);
  if (!card) notFound();
  const latest = new Map(activity.data?.map(opening => [opening.carrier_id, opening]));
  const carriers = card.card_carriers.map(item => {
    const data = latest.get(item.id);
    return {
      id: item.id, kind: item.kind, label: item.label, enabled: item.enabled, updatedAt: item.updated_at,
      last: activity.error ? t("Журнал временно недоступен") : data
        ? t(data.earlier ? "До изменения кода или статуса (Астана) · {0}" : "Последнее открытие (Астана) · {0}",
            `${formatAstana(data.scanned_at)} · ${data.via === "nfc" ? "NFC" : "QR"}`)
        : t("Открытий по этому коду пока нет"),
      lost: item.kind === "bracelet" ? braceletState(card.bracelet_lost_since) : "ok",
    };
  });
  const rank = (kind: string) => kind === "main" ? 0 : kind === "bracelet" ? 1 : 2;
  carriers.sort((a,b) => rank(a.kind) - rank(b.kind));

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <ButtonLink href="/dashboard" variant="ghost" className="px-0">{t("← Мои карточки")}</ButtonLink>
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 className="font-display text-3xl">Meder ID</h1>
          <span className="font-semibold text-muted">{card.person_name}</span>
        </div>
        <p className="text-ink-2">{t("У каждой вещи свой код. Если вещь потеряется, отключите только её. Остальные коды продолжат работать.")}</p>
      </div>
      {!card.is_active && <Alert tone="info">
        {t("Карточка отключена для всех носителей.")}
        <ButtonLink href={`/dashboard/cards/${id}/qr#manage-title`} variant="secondary" className="mt-2">{t("Включить карточку")}</ButtonLink>
      </Alert>}
      <CarrierManager card={id} active={card.is_active} items={carriers} />
    </div>
  );
}
