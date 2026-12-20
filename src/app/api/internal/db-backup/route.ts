import { createHmac, timingSafeEqual } from "node:crypto";
import { noStoreJson } from "@/lib/http";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

// The outbox bearer itself is never accepted here. Sign only this operation
// and a short time window. The recipient is configured inside PostgreSQL.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const stamp = request.headers.get("x-meder-time") ?? "";
  const signature = request.headers.get("x-meder-backup") ?? "";
  if (!secret || !/^\d{10}$/.test(stamp) || Math.abs(Date.now() / 1000 - Number(stamp)) > 90 ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(Buffer.from(signature, "hex"), createHmac("sha256", secret)
      .update("meder:db-backup:v1:" + stamp).digest())) {
    return noStoreJson({ error: "unauthorized" }, 401);
  }

  try {
    const { data, error } = await createAdminClient().rpc("encrypted_backup");
    if (error || !data) throw new Error("No encrypted snapshot");
    const encrypted = Buffer.from(data, "base64");
    // PostgreSQL pgcrypto returns an OpenPGP public-key encrypted session packet.
    if (encrypted.length < 1024 || (encrypted[0] !== 0xc1 && (encrypted[0] & 0xfc) !== 0x84)) {
      throw new Error("Invalid snapshot");
    }
    const stream = new ReadableStream({
      start(controller) {
        for (let i = 0; i < encrypted.length; i += 65536) controller.enqueue(encrypted.subarray(i, i + 65536));
        controller.close();
      },
    });
    return new Response(stream, { headers: {
      "Content-Type": "application/pgp-encrypted",
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'attachment; filename="meder.json.gpg"',
      "X-Meder-Size": String(encrypted.length),
    } });
  } catch {
    console.error("[backup] encrypted export unavailable");
    return noStoreJson({ error: "unavailable" }, 503);
  }
}
