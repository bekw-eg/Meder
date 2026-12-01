import { after, NextResponse } from "next/server";
import { z } from "zod";
import { currentUserIdIfSignedIn } from "@/lib/auth";
import { buildCardView } from "@/lib/card-view";
import { notifyScan } from "@/lib/notify";
import { loadActiveCard, logScan, resolveCardPhotoForLevel } from "@/lib/public-card";
import { shortUserAgent } from "@/lib/user-agent";

export const dynamic = "force-dynamic";

// Явное подтверждение в теле: случайный запрос без него данные не откроет.
const bodySchema = z.object({ confirm: z.literal(true) });

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * POST /c/[code]/emergency { confirm: true } -> данные уровня «медик» без ПИН.
 *
 * Break-Glass: работает, только если владелец выбрал этот режим. Лимита нет
 * намеренно — медик не должен упереться в блокировку. Защита — запись в
 * журнал с уровнем emergency и срочное уведомление владельцу.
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
    const logged = await logScan(loaded.card.id, "emergency", shortUserAgent(request.headers.get("user-agent")));
    if (logged.isNew) {
      after(() =>
        notifyScan({
          cardId: loaded.card.id,
          ownerId: loaded.ownerId,
          personName: loaded.card.person_name,
          level: "emergency",
        }),
      );
    }
  }

  const photoUrl = await resolveCardPhotoForLevel(loaded, "medic");
  const view = buildCardView({ ...loaded.card, photo_url: photoUrl }, loaded.flags, loaded.contacts, "medic");
  return json({ view });
}
