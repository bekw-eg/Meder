import { after } from "next/server";
import { z } from "zod";
import { currentUserIdIfSignedIn } from "@/lib/auth";
import { buildCardView } from "@/lib/card-view";
import { noStoreJson as json } from "@/lib/http";
import { notifyPinFailures, notifyScan } from "@/lib/notify";
import { PIN_ALERT_AFTER, PIN_DAILY_MAX, verifyPin } from "@/lib/pin";
import { loadActiveCard, logScan, registerPinAttempt, resolveCardPhotoForLevel } from "@/lib/public-card";
import { clientKey, hitLimitStrict } from "@/lib/rate-limit";
import { shortUserAgent } from "@/lib/user-agent";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ pin: z.string().max(16) });

/**
 * POST /c/[code]/medic { pin } -> данные уровня «медик».
 *
 * - лимит 5 попыток с одного клиента за 15 минут и не больше PIN_DAILY_MAX
 *   на карточку за сутки от всех (оба счётчика в БД, атомарно, fail closed).
 *   Раньше лимит был только на карточку: любой со ссылкой блокировал медика
 *   пятью неверными вводами, а 4-значный ПИН перебирался за ~3 недели;
 * - после PIN_ALERT_AFTER неверных за сутки владелец получает предупреждение;
 * - ПИН сравнивается в постоянное время;
 * - если ПИН не задан или карточка в режиме экстренного доступа, ответ такой
 *   же, как при неверном ПИН.
 */
export async function POST(request: Request, ctx: RouteContext<"/c/[code]/medic">) {
  const { code } = await ctx.params;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "bad_request" }, 400);

  const loaded = await loadActiveCard(code);
  if (!loaded) return json({ error: "not_found" }, 404);
  if (loaded.medicAccess !== "pin") return json({ error: "wrong_pin" }, 401);

  const client = await hitLimitStrict("pin", loaded.card.id, clientKey(request.headers));
  if (client === "error") return json({ error: "unavailable" }, 503);
  if (client !== "allowed") return json({ error: "too_many_attempts" }, 429);

  const attempt = await registerPinAttempt(loaded.card.id, PIN_DAILY_MAX);
  if (attempt.status === "limited") return json({ error: "too_many_attempts" }, 429);
  if (attempt.status === "error") return json({ error: "unavailable" }, 503);

  const ok = await verifyPin(parsed.data.pin, loaded.pinHash);
  if (!ok) {
    // attempts — все попытки за сутки, включая эту; верных среди них почти нет.
    if (attempt.attempts >= PIN_ALERT_AFTER) {
      after(() =>
        notifyPinFailures({
          cardId: loaded.card.id,
          ownerId: loaded.ownerId,
          personName: loaded.card.person_name,
          attempts: attempt.attempts,
        }),
      );
    }
    return json({ error: "wrong_pin" }, 401);
  }

  // Владелец, проверяющий свой ПИН, — не сканирование.
  const isOwner = (await currentUserIdIfSignedIn()) === loaded.ownerId;
  if (!isOwner) {
    await logScan(loaded.card.id, "medic", shortUserAgent(request.headers.get("user-agent")), {
      carrierRevision: loaded.carrierRevision,
    });
    after(() =>
      notifyScan({
        cardId: loaded.card.id,
        ownerId: loaded.ownerId,
        personName: loaded.card.person_name,
        level: "medic",
        client: clientKey(request.headers),
      }),
    );
  }

  const photoUrl = await resolveCardPhotoForLevel(loaded, "medic");
  const view = buildCardView({ ...loaded.card, photo_url: photoUrl }, loaded.flags, loaded.contacts, "medic");
  return json({ view });
}
