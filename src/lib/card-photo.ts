import "server-only";

import sharp from "sharp";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "./supabase/admin";
import type { Database } from "./supabase/database.types";

export const CARD_PHOTOS_BUCKET = "card-photos";
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

type AppSupabaseClient = SupabaseClient<Database>;

export function isOwnedCardPhotoPath(path: string | null | undefined, ownerId: string): path is string {
  return typeof path === "string" && path.startsWith(`${ownerId}/`);
}

type PhotoValidationResult =
  | {
      ok: true;
      bytes: Uint8Array;
      ext: "jpg" | "png" | "webp";
      contentType: "image/jpeg" | "image/png" | "image/webp";
    }
  | { ok: false; error: string };

/** Проверка фото по сигнатуре байтов (magic bytes), а не по MIME из браузера. */
export async function validatePhotoFile(file: File): Promise<PhotoValidationResult> {
  if (file.size <= 0) {
    return { ok: false, error: "Файл пустой. Выберите другое фото." };
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return { ok: false, error: "Фото больше 5 МБ. Выберите файл поменьше." };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ok: true, bytes, ext: "jpg", contentType: "image/jpeg" };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ok: true, bytes, ext: "png", contentType: "image/png" };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return { ok: true, bytes, ext: "webp", contentType: "image/webp" };
  }

  return { ok: false, error: "Поддерживаются только изображения JPG, PNG и WebP." };
}

/** Длинная сторона фото на карточке: хватает для экрана телефона, весит ~100 КБ. */
export const PHOTO_MAX_SIDE = 800;

/**
 * Перекодирование фото перед сохранением: поворот по EXIF, уменьшение и JPEG
 * без метаданных. EXIF телефона может содержать GPS-координаты места съёмки
 * (часто — дома), а фото на карточке видит любой, кто отсканировал QR.
 * sharp по умолчанию метаданные не копирует.
 */
export async function normalizePhoto(bytes: Uint8Array): Promise<Buffer | null> {
  try {
    return await sharp(bytes, { failOn: "error" })
      .rotate()
      .resize({ width: PHOTO_MAX_SIDE, height: PHOTO_MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  } catch (err) {
    console.error("[card-photo] normalize failed", err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Файлы пишет и удаляет только сервер: прямой доступ владельца к Storage закрыт
 * (миграция 20261224000100). userId — из проверенной сессии, а не из формы.
 */
export async function uploadCardPhoto(
  userId: string,
  file: File,
): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const checked = await validatePhotoFile(file);
  if (!checked.ok) return checked;

  const photo = await normalizePhoto(checked.bytes);
  if (!photo) return { ok: false, error: "Не удалось прочитать фото. Выберите другой файл." };

  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await createAdminClient().storage.from(CARD_PHOTOS_BUCKET).upload(path, photo, {
    contentType: "image/jpeg",
    upsert: false,
    cacheControl: "3600",
  });

  if (error) {
    console.error("[card-photo] upload failed", error.message);
    return { ok: false, error: "Не удалось загрузить фото. Попробуйте ещё раз." };
  }

  return { ok: true, path };
}

/** Сбой не мешает владельцу: непривязанный файл через сутки удалит sweepOrphanPhotos(). */
export async function deleteCardPhoto(ownerId: string, path: string | null | undefined): Promise<void> {
  // Старая запись может ссылаться на чужую папку, а клиент сервера обходит RLS.
  if (!isOwnedCardPhotoPath(path, ownerId)) return;
  try {
    const { error } = await createAdminClient().storage.from(CARD_PHOTOS_BUCKET).remove([path]);
    if (error) console.error("[card-photo] delete failed", error.message);
  } catch (err) {
    console.error("[card-photo] delete error", err instanceof Error ? err.message : err);
  }
}

/**
 * Удаляет файлы, которые больше суток не привязаны ни к одной карточке: после
 * сбоя удаления или сохранения. Возвращает, сколько удалено.
 */
export async function sweepOrphanPhotos(): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("orphaned_card_photos");
  if (error) throw new Error("orphan list unavailable");
  if (!data.length) return 0;
  const { data: removed, error: removeError } = await admin.storage.from(CARD_PHOTOS_BUCKET).remove(data);
  if (removeError) throw new Error("orphan cleanup failed");
  return removed.length;
}

export async function createSignedCardPhotoUrl(
  client: AppSupabaseClient,
  path: string | null | undefined,
  ownerId: string,
): Promise<string | null> {
  if (!isOwnedCardPhotoPath(path, ownerId)) return null;
  try {
    const { data, error } = await client.storage.from(CARD_PHOTOS_BUCKET).createSignedUrl(path, 900);
    if (error) {
      console.error("[card-photo] signed url failed", error.message);
      return null;
    }
    return data?.signedUrl ?? null;
  } catch (err) {
    console.error("[card-photo] signed url error", err instanceof Error ? err.message : err);
    return null;
  }
}
