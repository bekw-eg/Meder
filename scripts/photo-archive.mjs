import { ok } from "node:assert/strict";
import { createHash } from "node:crypto";

const bucket = "card-photos";
const digest = (bytes, algorithm = "sha256") => createHash(algorithm).update(bytes).digest("hex");

const isLocal = ({ hostname }) => ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
// Local stacks share a host under several names and differ only by port.
const project = url => isLocal(url) ? "local:" + url.port : url.hostname;

export function restoreOrigin(url, source) {
  const target = new URL(url);
  ok(isLocal(target) || (target.protocol === "https:" && /^[a-z0-9]+\.supabase\.co$/.test(target.hostname)),
    "Expected local or HTTPS Supabase project");
  ok(project(target) !== project(new URL(source)), "Refusing to restore to the source project");
  return target.origin;
}

export async function uploadPhoto(storage, { name, bytes, mime }) {
  const files = storage.from(bucket);
  // A retry may hit a duplicate. Only accept it if the stored bytes match.
  const { error } = await files.upload(name, bytes, { contentType: mime, upsert: false, cacheControl: "3600" });
  const { data, error: readError } = await files.download(name, { cacheNonce: crypto.randomUUID() }, { cache: "no-store" });
  ok(!readError && data && data.type === mime && bytes.equals(Buffer.from(await data.arrayBuffer())),
    error ? "Upload failed or a different photo already exists" : "Read-back mismatch");
}

// Walk the decrypted stream once to validate, then again for an explicit restore.
export async function verifyPhotos(snapshot, databaseHash, lines, onPhoto) {
  function rows(schema, table) {
    const entry = snapshot.tables.find(t => t.schema === schema && t.table === table);
    ok(entry, "Missing table");
    const records = JSON.parse(entry.data);
    ok(records.length === entry.count, "Invalid table length");
    return records;
  }
  ok(snapshot.format === "meder-v1" && rows("storage", "buckets").some(b => b.id === bucket && b.public === false),
    "Expected a private photo bucket");
  const objects = rows("storage", "objects").filter(o => o.bucket_id === bucket);
  const pending = new Map(objects.map(o => [o.name, o]));
  ok(objects.length === pending.size, "Duplicate object");
  for (const card of rows("public", "cards")) {
    ok(card.photo_path === null || pending.has(card.photo_path), "Card points to a missing photo");
  }

  let header;
  let total = 0;
  for await (const line of lines) {
    const item = JSON.parse(line);
    if (!header) {
      ok(item.format === "meder-photos-v1" && item.count === objects.length &&
        item.database === databaseHash && item.timestamp === snapshot.timestamp &&
        new URL(item.source).origin === item.source, "Photo archive belongs to a different snapshot");
      header = item;
      continue;
    }
    const object = pending.get(item.name);
    ok(object && object.version === item.version && item.name.split("/").every(part =>
      /^[a-zA-Z0-9_. -]+$/.test(part) && part !== "." && part !== ".."), "Unexpected object or version");
    const { size, mimetype: mime, eTag } = object.metadata;
    const bytes = Buffer.from(item.data, "base64");
    ok(["image/jpeg", "image/png", "image/webp"].includes(mime) && size > 0 && size <= 5242880 &&
      bytes.length === size && digest(bytes) === item.sha256 && '"' + digest(bytes, "md5") + '"' === eTag,
      "Photo integrity check failed");
    if (onPhoto) await onPhoto({ name: item.name, bytes, mime });
    pending.delete(item.name);
    total += size;
  }
  ok(header && !pending.size, "Incomplete photo archive");
  return { count: objects.length, bytes: total, source: header.source };
}
