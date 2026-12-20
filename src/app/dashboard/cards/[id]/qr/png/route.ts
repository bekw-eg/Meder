import { NextResponse } from "next/server";
import { getOwnCardForQr } from "@/lib/owner-cards";
import { findCarrier } from "@/lib/carriers";
import { cardUrl, qrPng } from "@/lib/qr";

export const dynamic = "force-dynamic";

/** PNG с QR для печати в типографии или на принтере наклеек. Только владельцу. */
export async function GET(request: Request, ctx: RouteContext<"/dashboard/cards/[id]/qr/png">) {
  const { id } = await ctx.params;
  const card = await getOwnCardForQr(id);
  if (!card) return new NextResponse("Not found", { status: 404 });

  const requested = new URL(request.url).searchParams.getAll("carrier");
  const carrier = findCarrier(card.card_carriers, requested.length > 1 ? requested : requested[0]);
  if (!carrier) return new NextResponse("Not found", { status: 404 });
  const png = await qrPng(cardUrl(carrier.code) + (carrier.kind === "bracelet" ? "?src=qr" : ""), 1200);
  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="meder-qr-${carrier.code}.png"`,
      "Cache-Control": "private, no-store",
    },
  });
}
