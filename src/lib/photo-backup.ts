import "server-only";
import { createHash } from "node:crypto";
import { createMessage, encrypt, readKey } from "openpgp";
import { z } from "zod";
import { CARD_PHOTOS_BUCKET, MAX_PHOTO_BYTES } from "@/lib/card-photo";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

const photo = z.object({
  name: z.string().min(1).refine((name) => name.split("/").every((part) =>
    /^[a-zA-Z0-9_. -]+$/.test(part) && part !== "." && part !== "..")),
  version: z.string().min(1),
  size: z.number().int().positive().max(MAX_PHOTO_BYTES),
  mime: z.enum(["image/jpeg", "image/webp", "image/png"]),
  etag: z.string().regex(/^"[a-f0-9]{32}"$/),
});

const inventory = z.object({
  recipient: z.string(),
  timestamp: z.string().min(1),
  private: z.literal(true),
  missing: z.literal(false),
  photos: z.array(photo),
});

function stream(source: AsyncGenerator<Uint8Array>) {
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = await source.next();
      if (next.done) controller.close();
      else controller.enqueue(next.value);
    },
    async cancel() { await source.return(undefined); },
  });
}

function line(record: object) {
  return Buffer.from(JSON.stringify(record) + "\n");
}

async function* records(admin: Admin, index: z.infer<typeof inventory>, database: string, signal: AbortSignal) {
  const bucket = admin.storage.from(CARD_PHOTOS_BUCKET);
  const source = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin;
  yield line({ format: "meder-photos-v1", timestamp: index.timestamp, database, source, count: index.photos.length });
  for (const item of index.photos) {
    const { data, error } = await bucket.download(item.name, { cacheNonce: item.version }, { cache: "no-store", signal });
    if (error || !data || data.size !== item.size || data.type !== item.mime) throw Error("Missing photo");
    const bytes = Buffer.from(await data.arrayBuffer());
    // Compare the single-part Storage ETag to detect an overwrite during export.
    if (createHash("md5").update(bytes).digest("hex") !== item.etag.slice(1, -1)) throw Error("Stale photo");
    yield line({ name: item.name, version: item.version, sha256: createHash("sha256").update(bytes).digest("hex"),
      data: bytes.toString("base64") });
  }
}

// The first line is the independently recoverable PostgreSQL backup. The rest
// carries one encrypted stream. Only a completed stream gets a final digest.
export function bundleStream(admin: Admin, bundle: unknown, database: Buffer, signal: AbortSignal) {
  async function* frames() {
    const digest = createHash("sha256").update(database).digest("hex");
    yield line({ database: database.toString("base64"), sha256: digest });
    try {
      const index = inventory.parse(bundle);
      const key = await readKey({ binaryKey: Buffer.from(index.recipient, "base64") });
      if (key.isPrivate()) throw Error("Unexpected key");
      const message = await createMessage({ binary: stream(records(admin, index, digest, signal)) });
      const encrypted = await encrypt({ message, encryptionKeys: key, format: "binary" });
      const hash = createHash("sha256");
      const reader = encrypted.getReader();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value.length) continue;
          hash.update(value);
          yield line({ chunk: Buffer.from(value).toString("base64") });
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
      yield line({ complete: hash.digest("hex") });
    } catch {
      console.error("[backup] photo export incomplete");
      yield line({ error: "incomplete" });
    }
  }
  return stream(frames());
}
