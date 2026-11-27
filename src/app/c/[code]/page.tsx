import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { currentUserIdIfSignedIn } from "@/lib/auth";
import { buildCardView } from "@/lib/card-view";
import { loadActiveCard, logScan } from "@/lib/public-card";
import { isLikelyBot, shortUserAgent } from "@/lib/user-agent";
import { CardScreen } from "./card-screen";

// Каждое открытие — новый запрос: запись в журнал, актуальные данные.
export const dynamic = "force-dynamic";

// Имя человека не выносим в заголовок: превью ссылок в мессенджерах его не покажут.
export const metadata: Metadata = {
  title: "Экстренная карточка",
  robots: { index: false, follow: false, nocache: true },
};

export default async function CardPage({ params }: PageProps<"/c/[code]">) {
  const { code } = await params;
  const loaded = await loadActiveCard(code);
  if (!loaded) notFound();

  // Владелец смотрит свою карточку — это предпросмотр, не сканирование.
  const isOwnerPreview = (await currentUserIdIfSignedIn()) === loaded.ownerId;

  const ua = (await headers()).get("user-agent");
  if (!isOwnerPreview && !isLikelyBot(ua)) {
    await logScan(loaded.card.id, "public", shortUserAgent(ua));
  }

  const view = buildCardView(loaded.card, loaded.flags, loaded.contacts, "public");
  return <CardScreen code={code} view={view} ownerPreview={isOwnerPreview} />;
}
