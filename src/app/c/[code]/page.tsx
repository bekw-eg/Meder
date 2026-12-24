import type { Metadata } from "next";
import { headers } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { currentUserIdIfSignedIn } from "@/lib/auth";
import { buildCardView } from "@/lib/card-view";
import { getDict } from "@/lib/i18n/server";
import { cardPath, parseScanVia, UNAVAILABLE } from "@/lib/nfc";
import { hasNotificationChats, notifyLostBraceletScan, notifyScan } from "@/lib/notify";
import { logScan, lookupCardCode, resolveCardPhotoForLevel } from "@/lib/public-card";
import { clientKey } from "@/lib/rate-limit";
import { createLocationScanToken, scanSessionHash } from "@/lib/scan-session";
import { isLikelyBot, shortUserAgent } from "@/lib/user-agent";
import { CardScreen } from "./card-screen";
import { LostBraceletScreen } from "./lost-bracelet";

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
  const { src } = await searchParams;
  const requestedVia = parseScanVia(src);
  // Не оборачивать маршрут в loading.tsx: нужно настоящее перенаправление, а памятка
  // и телефонные ссылки должны быть видны даже без JavaScript.
  const found = await lookupCardCode(code, requestedVia);
  // Не notFound(): отсюда он отдаёт пустой HTML, и номера 103 и 112 появляются
  // только после загрузки всего JavaScript. По этому адресу 404 приходит готовым.
  if (!found) redirect(cardPath(code, src, UNAVAILABLE));

  const requestHeaders = await headers();
  const ua = requestHeaders.get("user-agent");

  if (found.kind === "lostBracelet") {
    const { bracelet } = found;
    const isOwnerPreview = (await currentUserIdIfSignedIn()) === bracelet.ownerId;
    if (!isOwnerPreview && !isLikelyBot(ua)) {
      const client = clientKey(requestHeaders);
      const logged = await logScan(bracelet.cardId, "public", shortUserAgent(ua), {
        carrierRevision: bracelet.carrierRevision,
        // На браслете бывает и напечатанный QR его кода.
        via: src === "qr" ? "qr" : "nfc",
        rateKey: client,
        sessionHash: scanSessionHash(requestHeaders),
      });
      if (logged.isNew) after(() => notifyLostBraceletScan({ ...bracelet, client }));
    }
    const notified = await hasNotificationChats(bracelet.ownerId).catch(() => false);
    return <LostBraceletScreen ownerPreview={isOwnerPreview} notified={notified} />;
  }

  const { loaded, pendingLost } = found;
  // Код браслета записывают только на NFC-метку.
  const via = found.viaBracelet && src !== "qr" ? "nfc" : requestedVia;

  // Владелец смотрит свою карточку — это предпросмотр, не сканирование.
  const isOwnerPreview = (await currentUserIdIfSignedIn()) === loaded.ownerId;

  let scanId: string | null = null;
  const canLogScan = !isOwnerPreview && !isLikelyBot(ua);
  const sessionHash = canLogScan ? scanSessionHash(requestHeaders) : null;
  if (canLogScan) {
    const client = clientKey(requestHeaders);
    const logged = await logScan(loaded.card.id, "public", shortUserAgent(ua), {
      carrierRevision: loaded.carrierRevision,
      via,
      rateKey: client,
      sessionHash,
    });
    scanId = logged.id;
    // Перезагрузка или смена языка — то же открытие: в режиме «Пропал»
    // (без антидребезга) иначе каждая ушла бы срочным уведомлением.
    // И постановка в очередь, и отправка — после ответа: карточка не ждёт
    // ни базу, ни Telegram. Задание всё равно сохраняется в БД до отправки.
    // Браслет отмечен потерянным, но ещё не заблокирован: срочно сообщаем
    // владельцу, что его открыли, — вдруг он на человеке и отметка ошибочная.
    // Режим «Пропал» важнее: его уведомление и так срочное.
    if (logged.isNew && pendingLost && !loaded.missing) {
      after(() => notifyLostBraceletScan({ ...pendingLost, client }));
    } else if (logged.isNew) {
      after(() =>
        notifyScan({
          cardId: loaded.card.id,
          ownerId: loaded.ownerId,
          personName: loaded.card.person_name,
          level: "public",
          missing: loaded.missing,
          client,
        }),
      );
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
      locationToken={scanId && sessionHash ? createLocationScanToken(code, scanId, sessionHash) : null}
      locationUnavailable={canLogScan && !scanId}
      ownerPreview={isOwnerPreview}
    />
  );
}
