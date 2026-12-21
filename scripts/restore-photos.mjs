import { createHash } from "node:crypto";
import { createReadStream, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { ok } from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { verifyPhotos, restoreOrigin, uploadPhoto } from "./photo-archive.mjs";

const [mode, database, photos, encryptedDatabase] = process.argv.slice(2);
ok(["--check", "--restore"].includes(mode) && database && photos && encryptedDatabase,
  "Usage: node scripts/restore-photos.mjs --check|--restore db.json photos.ndjson db.json.gpg");

try {
  const snapshot = JSON.parse(readFileSync(database, "utf8"));
  const hash = createHash("sha256").update(readFileSync(encryptedDatabase)).digest("hex");
  const lines = () => createInterface({ input: createReadStream(photos), crlfDelay: Infinity });
  const { count, bytes, source } = await verifyPhotos(snapshot, hash, lines());
  console.log({ checked: count, bytes });

  if (mode === "--restore") {
    const url = restoreOrigin(process.env.RESTORE_SUPABASE_URL, source);
    const { storage } = createClient(url, process.env.RESTORE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await storage.getBucket("card-photos");
    ok(!error && data?.public === false, "Expected a private target bucket");
    await verifyPhotos(snapshot, hash, lines(), photo => uploadPhoto(storage, photo));
    console.log({ restoredAndReadBack: count });
  }
} catch (error) {
  // Storage errors and JSON parse failures may contain identifying data.
  console.error(error?.code === "ERR_ASSERTION" ? error.message : "Check archive files and target settings");
  process.exitCode = 1;
}
