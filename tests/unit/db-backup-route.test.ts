import { createHash, createHmac } from "node:crypto";
import { decrypt, generateKey, readMessage } from "openpgp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyPhotos, restoreOrigin, uploadPhoto } from "../../scripts/photo-archive.mjs";

const { rpc, download } = vi.hoisted(() => ({ rpc: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc, storage: { from: () => ({ download }) } }),
}));
import { POST } from "@/app/api/internal/db-backup/route";

const key = "test-key";
const send = (delta = 0, secret = key, bundle = false, version = bundle ? "v2" : "v1") => {
  const stamp = String(Math.floor(Date.now() / 1000) + delta);
  return POST(new Request("https://example.test/api/internal/db-backup", {
    method: "POST",
    headers: {
      "X-Meder-Time": stamp,
      "X-Meder-Format": bundle ? "bundle" : "",
      "X-Meder-Backup": createHmac("sha256", secret).update("meder:db-backup:" + version + ":" + stamp).digest("hex"),
    },
  }));
};

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", key);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); rpc.mockReset(); download.mockReset(); });

describe("Encrypted DB backup", () => {
  it("rejects missing, wrong, future and expired signatures before querying", async () => {
    expect((await POST(new Request("https://example.test", { method: "POST" }))).status).toBe(401);
    expect((await send(0, "wrong")).status).toBe(401);
    expect((await send(120)).status).toBe(401);
    expect((await send(-120)).status).toBe(401);
    expect((await send(0, key, true, "v1")).status).toBe(401);
    expect((await send(0, key, false, "v2")).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await send()).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("streams the encrypted bytes without caching", async () => {
    const archive = Buffer.alloc(70000, 0xc1);
    rpc.mockResolvedValueOnce({ data: archive.toString("base64") });
    const r = await send();
    expect(rpc).toHaveBeenCalledWith("encrypted_backup");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(r.headers.get("x-meder-size")).toBe(String(archive.length));
    expect(Buffer.from(await r.arrayBuffer()).equals(archive)).toBe(true);
  });
  it("does not forward database errors or plaintext", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValueOnce({ error: "sensitive" }).mockResolvedValueOnce({ data: "plaintext" });
    for (let i = 0; i < 2; i++) {
      const r = await send();
      expect(r.status).toBe(503);
      expect(await r.json()).toEqual({ error: "unavailable" });
    }
  });
});

describe("Encrypted Storage backup", () => {
  const bytes = Buffer.from("private fixture");
  const mime = "image/jpeg";
  const blob = () => new Blob([bytes], { type: mime });
  const etag = '"' + createHash("md5").update(bytes).digest("hex") + '"';
  const photo = { name: "owner/test.jpg", version: "revision", size: bytes.length, mime, etag };
  const database = Buffer.alloc(1100, 0xc1);
  const databaseHash = createHash("sha256").update(database).digest("hex");
  const timestamp = new Date().toISOString();
  const table = (schema: string, table: string, rows: unknown[]) =>
    ({ schema, table, data: JSON.stringify(rows), count: rows.length });
  const snapshot = (photos: typeof photo[]) => ({
    format: "meder-v1", timestamp,
    tables: [
      table("storage", "buckets", [{ id: "card-photos", public: false }]),
      table("storage", "objects", photos.map(p => ({
        bucket_id: "card-photos", name: p.name, version: p.version,
        metadata: { size: p.size, mimetype: p.mime, eTag: p.etag },
      }))),
      table("public", "cards", photos.map(p => ({ photo_path: p.name }))),
    ],
  });

  async function exportBundle(photos: typeof photo[], extra = {}) {
    const { publicKey, privateKey } = await generateKey({ type: "ecc", userIDs: [{ name: "test" }], format: "object" });
    rpc.mockResolvedValueOnce({ data: {
      database: database.toString("base64"), timestamp, private: true, missing: false, photos,
      recipient: Buffer.from(publicKey.write()).toString("base64"), ...extra,
    } });
    const response = await send(0, key, true);
    expect(rpc).toHaveBeenCalledWith("encrypted_backup_bundle");
    expect(response.headers.get("cache-control")).toContain("no-store");
    const wire = await response.text();
    for (const secret of [photo.name, bytes.toString("base64"), etag, "private fixture"]) {
      expect(wire).not.toContain(secret);
    }
    const [db, ...frames] = wire.trim().split("\n").map(line => JSON.parse(line));
    expect(db).toEqual({ database: database.toString("base64"), sha256: databaseHash });
    const end = frames.pop();
    if (!end.complete) {
      expect(end).toEqual({ error: "incomplete" });
      return null;
    }
    const encrypted = Buffer.concat(frames.map(frame => Buffer.from(frame.chunk, "base64")));
    expect(createHash("sha256").update(encrypted).digest("hex")).toBe(end.complete);
    const message = await readMessage({ binaryMessage: encrypted });
    const { data } = await decrypt({ message, decryptionKeys: privateKey, format: "binary" });
    return Buffer.from(data).toString().trim().split("\n");
  }

  it("round trips the whole bucket including unlinked objects and detects mixed or incomplete backups", async () => {
    const photos = [photo, { ...photo, name: "owner/b.jpg" }];
    download.mockResolvedValue({ data: blob() });
    const lines = (await exportBundle(photos))!;
    const db = snapshot(photos);
    db.tables[2] = table("public", "cards", [{ photo_path: photo.name }]);
    const restore = vi.fn();
    expect(await verifyPhotos(db, databaseHash, lines, restore)).toMatchObject({ count: 2, bytes: bytes.length * 2 });
    expect(restore).toHaveBeenCalledWith({ name: photo.name, bytes, mime });
    await expect(verifyPhotos(db, "wrong", lines)).rejects.toThrow(/different snapshot/);
    await expect(verifyPhotos(db, databaseHash, lines.slice(0, 2))).rejects.toThrow(/Incomplete/);
    await expect(verifyPhotos(db, databaseHash, [...lines, lines[1]])).rejects.toThrow(/Unexpected/);
    const corrupt = JSON.stringify({ ...JSON.parse(lines[1]), data: "AAAA" });
    await expect(verifyPhotos(db, databaseHash, [lines[0], corrupt])).rejects.toThrow(/integrity/);
  });
  it("encrypts a verifiable empty bucket", async () => {
    const lines = await exportBundle([]);
    expect(await verifyPhotos(snapshot([]), databaseHash, lines)).toMatchObject({ count: 0, bytes: 0 });
    expect(download).not.toHaveBeenCalled();
  });
  it("never completes a partial or unsafe photo archive", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await exportBundle([photo], { private: false })).toBeNull();
    expect(await exportBundle([photo], { missing: true })).toBeNull();
    expect(await exportBundle([{ ...photo, name: "owner/../secrets" }])).toBeNull();
    expect(download).not.toHaveBeenCalled();
    download.mockResolvedValueOnce({ error: "private fixture" })
      .mockResolvedValueOnce({ data: new Blob([Buffer.alloc(bytes.length)], { type: mime }) });
    expect(await exportBundle([photo])).toBeNull();
    expect(await exportBundle([photo])).toBeNull();
  });
  it("refuses the source project and never overwrites a conflicting upload", async () => {
    const source = "https://example.supabase.co";
    expect(() => restoreOrigin(source + "/", source)).toThrow(/source/);
    expect(restoreOrigin("http://127.0.0.1:54321", source)).toBe("http://127.0.0.1:54321");
    expect(() => restoreOrigin("http://localhost:54321", "http://127.0.0.1:54321")).toThrow(/source/);
    expect(restoreOrigin("http://127.0.0.1:55321", "http://127.0.0.1:54321")).toBe("http://127.0.0.1:55321");
    expect(() => restoreOrigin("https://example.com", source)).toThrow(/Supabase project/);
    const upload = vi.fn().mockResolvedValue({ error: "duplicate" });
    download.mockResolvedValueOnce({ data: blob() }).mockResolvedValueOnce({ data: new Blob(["different"], { type: mime }) });
    const storage = { from: () => ({ upload, download }) };
    const file = { name: photo.name, bytes, mime };
    await uploadPhoto(storage, file);
    expect(upload).toHaveBeenCalledWith(file.name, bytes, expect.objectContaining({ upsert: false }));
    await expect(uploadPhoto(storage, file)).rejects.toThrow(/different/);
  });
});
