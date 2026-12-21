import { createHmac, timingSafeEqual } from "node:crypto";
import { noStoreJson } from "@/lib/http";
import { bundleStream } from "@/lib/photo-backup";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

// The outbox bearer itself is never accepted here. Sign only this operation
// and a short time window. The recipient is configured inside PostgreSQL.
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const stamp = request.headers.get("x-meder-time") ?? "";
  const signature = request.headers.get("x-meder-backup") ?? "";
  const bundle = request.headers.get("x-meder-format") === "bundle";
  const scope = bundle ? "meder:db-backup:v2:" : "meder:db-backup:v1:";
  if (!secret || !/^\d{10}$/.test(stamp) || Math.abs(Date.now() / 1000 - Number(stamp)) > 90 ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(Buffer.from(signature, "hex"), createHmac("sha256", secret)
      .update(scope + stamp).digest())) {
    return noStoreJson({ error: "unauthorized" }, 401);
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc(bundle ? "encrypted_backup_bundle" : "encrypted_backup");
    const snapshot = bundle && data && typeof data === "object" && !Array.isArray(data) ? data.database : data;
    if (error || typeof snapshot !== "string") throw new Error("No encrypted snapshot");
    const encrypted = Buffer.from(snapshot, "base64");
    // PostgreSQL pgcrypto returns an OpenPGP public-key encrypted session packet.
    if (encrypted.length < 1024 || (encrypted[0] !== 0xc1 && (encrypted[0] & 0xfc) !== 0x84)) {
      throw new Error("Invalid snapshot");
    }
    if (bundle) {
      return new Response(bundleStream(admin, data, encrypted, request.signal), { headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      } });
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
