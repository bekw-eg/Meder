import { after } from "next/server";
import { z } from "zod";
import { currentUserIdIfSignedIn } from "@/lib/auth";
import { buildEmergencyView } from "@/lib/card-view";
import { noStoreJson as json } from "@/lib/http";
import { hasNotificationChats, notifyScan } from "@/lib/notify";
import { loadActiveCard, logScan, resolveCardPhotoForLevel } from "@/lib/public-card";
import { clientKey, hitLimit } from "@/lib/rate-limit";
import { scanSessionHash } from "@/lib/scan-session";
import { shortUserAgent } from "@/lib/user-agent";

export const dynamic = "force-dynamic";

// Явное подтверждение в теле: случайный запрос без него данные не откроет.
const bodySchema = z.object({ confirm: z.literal(true) });

/**
 * POST /c/[code]/emergency { confirm: true } -> данные для медика без ПИН.
 *
 * Break-Glass: нажать кнопку может любой, у кого есть ссылка, поэтому:
 * - работает, только если владелец выбрал этот режим И подключил хотя бы одно
 *   уведомление в Telegram — без него об открытии никто бы не узнал;
 * - отдаёт урезанный набор (buildEmergencyView): без полной даты рождения
 *   и номеров семьи кроме главного; фото — только если владелец открыл его всем;
 * - каждое открытие пишется в журнал с уровнем emergency и срочно уходит
 *   владельцу; с одного клиента — не больше LIMITS.emergency.
 */
export async function POST(request: Request, ctx: RouteContext<"/c/[code]/emergency">) {
  const { code } = await ctx.params;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const loaded = await loadActiveCard(code);
  if (!loaded) return json({ error: "not_found" }, 404);
  if (loaded.medicAccess !== "break_glass") return json({ error: "not_available" }, 403);

  // Владелец, проверяющий свою карточку, — не экстренное открытие.
  const isOwner = (await currentUserIdIfSignedIn()) === loaded.ownerId;
  if (!isOwner) {
    let notifiable: boolean;
    try {
      notifiable = await hasNotificationChats(loaded.ownerId);
    } catch (err) {
      console.error("[emergency] recipients check failed", err instanceof Error ? err.message : err);
      return json({ error: "unavailable" }, 503);
    }
    if (!notifiable) return json({ error: "not_available" }, 403);

    const client = clientKey(request.headers);
    if ((await hitLimit("emergency", loaded.card.id, client)) !== "allowed") {
      return json({ error: "too_many_attempts" }, 429);
    }

    const logged = await logScan(loaded.card.id, "emergency", shortUserAgent(request.headers.get("user-agent")), {
      carrierRevision: loaded.carrierRevision,
      sessionHash: scanSessionHash(request.headers),
    });
    if (logged.isNew) {
      // Постановка в очередь — после ответа: медик получает данные без ожидания базы.
      after(() =>
        notifyScan({
          cardId: loaded.card.id,
          ownerId: loaded.ownerId,
          personName: loaded.card.person_name,
          level: "emergency",
          client,
        }),
      );
    }
  }

  const photoUrl = await resolveCardPhotoForLevel(loaded, "public");
  const view = buildEmergencyView({ ...loaded.card, photo_url: photoUrl }, loaded.flags, loaded.contacts);
  return json({ view });
}
