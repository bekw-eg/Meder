import { after, NextResponse } from "next/server";
import { notifyScan } from "@/lib/notify";
import { z } from "zod";
import { currentUserIdIfSignedIn } from "@/lib/auth";
import { buildCardView } from "@/lib/card-view";
import { verifyPin } from "@/lib/pin";
import { loadActiveCard, logScan, registerPinAttempt, resolveCardPhotoForLevel } from "@/lib/public-card";
import { shortUserAgent } from "@/lib/user-agent";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ pin: z.string().max(16) });

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * POST /c/[code]/medic { pin } -> данные уровня «медик».
 *
 * - лимит 5 попыток на карточку за 15 минут (считается в БД атомарно);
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

  const attempt = await registerPinAttempt(loaded.card.id);
  if (attempt === "limited") return json({ error: "too_many_attempts" }, 429);
  if (attempt === "error") return json({ error: "unavailable" }, 503);

  const ok = await verifyPin(parsed.data.pin, loaded.pinHash);
  if (!ok) return json({ error: "wrong_pin" }, 401);

  // Владелец, проверяющий свой ПИН, — не сканирование.
  const isOwner = (await currentUserIdIfSignedIn()) === loaded.ownerId;
  if (!isOwner) {
    await logScan(loaded.card.id, "medic", shortUserAgent(request.headers.get("user-agent")));
    after(() =>
      notifyScan({
        cardId: loaded.card.id,
        ownerId: loaded.ownerId,
        personName: loaded.card.person_name,
        level: "medic",
      }),
    );
  }

  const photoUrl = await resolveCardPhotoForLevel(loaded, "medic");
  const view = buildCardView({ ...loaded.card, photo_url: photoUrl }, loaded.flags, loaded.contacts, "medic");
  return json({ view });
}
