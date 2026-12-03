import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { currentUserIdIfSignedIn } from "@/lib/auth";
import { buildCardView } from "@/lib/card-view";
import { getDict } from "@/lib/i18n/server";
import { parseScanVia } from "@/lib/nfc";
import { notifyScan } from "@/lib/notify";
import { loadActiveCard, logScan, resolveCardPhotoForLevel } from "@/lib/public-card";
import { isLikelyBot, shortUserAgent } from "@/lib/user-agent";
import { CardScreen } from "./card-screen";

// Каждое открытие — новый запрос: запись в журнал, актуальные данные.
export const dynamic = "force-dynamic";

// Имя человека не выносим в заголовок: превью ссылок в мессенджерах его не покажут.
export async function generateMetadata(): Promise<Metadata> {
  const { dict } = await getDict();
  return {
    title: dict.card.pageTitle,
    robots: { index: false, follow: false, nocache: true },
  };
}

export default async function CardPage({ params, searchParams }: PageProps<"/c/[code]">) {
  const { code } = await params;
  const via = parseScanVia((await searchParams).src);
  const loaded = await loadActiveCard(code);
  if (!loaded) notFound();

  // Владелец смотрит свою карточку — это предпросмотр, не сканирование.
  const isOwnerPreview = (await currentUserIdIfSignedIn()) === loaded.ownerId;

  const ua = (await headers()).get("user-agent");
  let scanId: string | null = null;
  if (!isOwnerPreview && !isLikelyBot(ua)) {
    const logged = await logScan(loaded.card.id, "public", shortUserAgent(ua), via);
    scanId = logged.id;
    // Перезагрузка или смена языка — то же открытие: в режиме «Пропал»
    // (без антидребезга) иначе каждая ушла бы срочным уведомлением.
    // Уведомление уходит уже после ответа: карточка открывается без ожидания Telegram.
    if (logged.isNew) {
      after(() =>
        notifyScan({
          cardId: loaded.card.id,
          ownerId: loaded.ownerId,
          personName: loaded.card.person_name,
          level: "public",
          missing: loaded.missing,
        }),
      );
    }
  }

  const photoUrl = await resolveCardPhotoForLevel(loaded, "public");
  const view = buildCardView({ ...loaded.card, photo_url: photoUrl }, loaded.flags, loaded.contacts, "public");
  return (
    <CardScreen
      code={code}
      view={view}
      medicAccess={loaded.medicAccess}
      seizureMinutes={loaded.seizureMinutes}
      communicator={loaded.communicator}
      missing={loaded.missing}
      scanId={scanId}
      ownerPreview={isOwnerPreview}
    />
  );
}
