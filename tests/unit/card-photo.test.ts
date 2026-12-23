import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

const { rpc, remove } = vi.hoisted(() => ({ rpc: vi.fn(), remove: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ rpc, storage: { from: () => ({ remove }) } }),
}));
import { createSignedCardPhotoUrl, deleteCardPhoto, normalizePhoto, PHOTO_MAX_SIDE, sweepOrphanPhotos } from "@/lib/card-photo";

function photo(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: "#c84" } });
}

describe("фото карточки перед сохранением", () => {
  it("убирает EXIF (в нём бывают координаты места съёмки)", async () => {
    const input = await photo(400, 300)
      .withExif({ IFD0: { Copyright: "home", Make: "Phone" } })
      .jpeg()
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();

    const out = await normalizePhoto(input);
    expect(out).not.toBeNull();
    const meta = await sharp(out!).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.exif).toBeUndefined();
  });

  it("уменьшает до 800 px по длинной стороне и учитывает поворот из EXIF", async () => {
    const input = await photo(2400, 1200).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const meta = await sharp((await normalizePhoto(input))!).metadata();
    expect([meta.width, meta.height]).toEqual([PHOTO_MAX_SIDE / 2, PHOTO_MAX_SIDE]);
    expect(meta.orientation).toBeUndefined();
  });

  it("маленькое фото не растягивает, PNG с прозрачностью — на белом фоне", async () => {
    const input = await sharp({ create: { width: 200, height: 100, channels: 4, background: "#0000" } })
      .png()
      .toBuffer();
    const meta = await sharp((await normalizePhoto(input))!).metadata();
    expect([meta.width, meta.height, meta.format, meta.hasAlpha]).toEqual([200, 100, "jpeg", false]);
  });

  it("битый файл — null, а не исключение", async () => {
    const broken = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    expect(await normalizePhoto(broken)).toBeNull();
  });
});

it("подписывает только путь из папки владельца карточки", async () => {
  const createSignedUrl = vi.fn().mockResolvedValue({ data: { signedUrl: "https://example.test/photo" }, error: null });
  const from = vi.fn().mockReturnValue({ createSignedUrl });
  const client = { storage: { from } } as unknown as Parameters<typeof createSignedCardPhotoUrl>[0];

  await expect(createSignedCardPhotoUrl(client, "other/photo.jpg", "owner")).resolves.toBeNull();
  expect(from).not.toHaveBeenCalled();

  await expect(createSignedCardPhotoUrl(client, "owner/photo.jpg", "owner")).resolves.toBe("https://example.test/photo");
  expect(from).toHaveBeenCalledWith("card-photos");
  expect(createSignedUrl).toHaveBeenCalledWith("owner/photo.jpg", 900);
});

describe("удаление файлов сервером", () => {
  it("не трогает файл из чужой папки: клиент сервера обходит RLS", async () => {
    remove.mockResolvedValue({ data: [], error: null });
    await deleteCardPhoto("owner", "other/photo.jpg");
    await deleteCardPhoto("owner", null);
    expect(remove).not.toHaveBeenCalled();
    await deleteCardPhoto("owner", "owner/photo.jpg");
    expect(remove).toHaveBeenCalledExactlyOnceWith(["owner/photo.jpg"]);
  });

  it("убирает только файлы из списка базы и сообщает о сбое", async () => {
    remove.mockReset();
    rpc.mockResolvedValueOnce({ data: [], error: null });
    expect(await sweepOrphanPhotos()).toBe(0);
    expect(remove).not.toHaveBeenCalled();

    rpc.mockResolvedValue({ data: ["gone/a.jpg", "gone/b.jpg"], error: null });
    remove.mockResolvedValueOnce({ data: [{}, {}], error: null });
    expect(await sweepOrphanPhotos()).toBe(2);
    expect(remove).toHaveBeenCalledWith(["gone/a.jpg", "gone/b.jpg"]);

    remove.mockResolvedValueOnce({ data: null, error: { message: "down" } });
    await expect(sweepOrphanPhotos()).rejects.toThrow();
    rpc.mockResolvedValueOnce({ data: null, error: { message: "down" } });
    await expect(sweepOrphanPhotos()).rejects.toThrow();
  });
});
