import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui";
import { getOwnerTranslator } from "@/lib/i18n/server";
import { loadCheck } from "@/lib/meder-check";
import { cardUrl, qrSvg } from "@/lib/qr";
import { CheckFlow } from "./check-flow";

export const metadata = { title: "Meder Check" };

export default async function CheckPage({ params }: PageProps<"/dashboard/cards/[id]/check">) {
  const { id } = await params;
  const t = await getOwnerTranslator();
  const check = await loadCheck(id);
  if (!check) notFound();
  const { card, view } = check;
  const qr = view.step === 2 ? await qrSvg(cardUrl(card.public_code)) : null;
  return (
    <div className="mx-auto max-w-xl">
      <ButtonLink href="/dashboard" variant="ghost" className="px-0">{t("← Мои карточки")}</ButtonLink>
      <div className="mt-2 mb-5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h1 className="font-display text-3xl">{t("Проверка карточки")}</h1>
        <p className="font-semibold text-muted [overflow-wrap:anywhere]">{card.person_name}</p>
      </div>
      <CheckFlow key={view.token} id={card.id} view={view} active={card.is_active && !view.mainDisabled}
        summary={card.summary} code={card.public_code} qr={qr} lost={Boolean(card.bracelet_lost_since)} />
    </div>
  );
}
