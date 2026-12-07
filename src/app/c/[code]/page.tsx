import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { currentUserIdIfSignedIn } from "@/lib/auth";
import { buildCardView } from "@/lib/card-view";
import { getDict } from "@/lib/i18n/server";
import { parseScanVia } from "@/lib/nfc";
import { hasNotificationChats, notifyScan } from "@/lib/notify";
import { loadActiveCard, logScan, resolveCardPhotoForLevel } from "@/lib/public-card";
import { clientKey } from "@/lib/rate-limit";
import { scanSessionHash } from "@/lib/scan-session";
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
  // Не оборачивать маршрут в loading.tsx: нужен настоящий 404, а памятка
  // и телефонные ссылки должны быть видны даже без JavaScript.
  const loaded = await loadActiveCard(code);
  if (!loaded) notFound();

  // Владелец смотрит свою карточку — это предпросмотр, не сканирование.
  const isOwnerPreview = (await currentUserIdIfSignedIn()) === loaded.ownerId;

  const requestHeaders = await headers();
  const ua = requestHeaders.get("user-agent");
  let scanId: string | null = null;
  if (!isOwnerPreview && !isLikelyBot(ua)) {
    const logged = await logScan(loaded.card.id, "public", shortUserAgent(ua), {
      via,
      rateKey: clientKey(requestHeaders),
      sessionHash: scanSessionHash(requestHeaders),
    });
    scanId = logged.id;
    // Перезагрузка или смена языка — то же открытие: в режиме «Пропал»
    // (без антидребезга) иначе каждая ушла бы срочным уведомлением.
    // Уведомление уходит уже после ответа: карточка открывается без ожидания Telegram.
    if (logged.isNew) {
      await notifyScan({
        cardId: loaded.card.id,
        ownerId: loaded.ownerId,
        personName: loaded.card.person_name,
        level: "public",
        missing: loaded.missing,
      });
    }
  }

  // Экстренный доступ без кода работает, только если о нём узнают близкие.
  // Ошибку проверки не считаем отказом: окончательно решает роут /emergency.
  const breakGlassAvailable =
    loaded.medicAccess === "break_glass" &&
    (isOwnerPreview || (await hasNotificationChats(loaded.ownerId).catch(() => true)));

  const photoUrl = await resolveCardPhotoForLevel(loaded, "public");
  const view = buildCardView({ ...loaded.card, photo_url: photoUrl }, loaded.flags, loaded.contacts, "public");
  return (
    <CardScreen
      code={code}
      view={view}
      medicAccess={loaded.medicAccess}
      breakGlassAvailable={breakGlassAvailable}
      seizureMinutes={loaded.seizureMinutes}
      communicator={loaded.communicator}
      missing={loaded.missing}
      scanId={scanId}
      ownerPreview={isOwnerPreview}
    />
  );
}
