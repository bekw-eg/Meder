"use client";

import { useOwnerTranslator } from "@/lib/i18n/owner-locale";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function PhotoField({
  photoInputId,
  showPhotoId,
  initialPhotoUrl,
  defaultShowPhoto,
  monogram,
  serverError,
  onRemoveChange,
}: {
  photoInputId: string;
  showPhotoId: string;
  initialPhotoUrl: string | null;
  defaultShowPhoto: boolean;
  monogram: string;
  serverError?: string;
  onRemoveChange: (removed: boolean) => void;
}) {
  const t = useOwnerTranslator();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [removed, setRemoved] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const displayedPhotoUrl = objectUrl ?? (removed ? null : initialPhotoUrl);
  const effectiveError = localError ?? serverError;

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
      e.target.value = "";
      setLocalError(t("Поддерживаются только изображения JPG, PNG и WebP."));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      e.target.value = "";
      setLocalError(t("Фото больше 5 МБ. Выберите файл поменьше."));
      return;
    }

    setLocalError(null);
    setRemoved(false);
    onRemoveChange(false);
    setObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }

  function handleRemove() {
    if (fileInputRef.current) fileInputRef.current.value = "";
    setLocalError(null);
    setObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setRemoved(true);
    onRemoveChange(true);
  }

  return (
    <div className="rounded-2xl border border-rule bg-paper p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <label
          htmlFor={photoInputId}
          className="group relative flex size-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-[1.5px] border-line bg-surface transition-colors hover:border-accent"
          aria-label={displayedPhotoUrl ? t("Заменить фото") : t("Загрузить фото")}
        >
          {displayedPhotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- локальный object URL или подписанный URL
            <img src={displayedPhotoUrl} alt={t("Фото карточки")} className="size-full object-cover" />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 text-muted transition-colors group-hover:text-accent">
              <span className="font-display text-2xl font-bold text-ink">{monogram}</span>
              <span className="text-[11px] font-bold uppercase tracking-wide">{t("Фото")}</span>
            </div>
          )}
        </label>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">{t("Фото")}</p>
          <p className="mt-0.5 text-xs text-muted">{t("JPG, PNG, WebP до 5 МБ")}</p>

          <input
            ref={fileInputRef}
            id={photoInputId}
            name="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleChange}
            className="sr-only"
          />

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <label
              htmlFor={photoInputId}
              className="sticker-btn sticker-btn-secondary min-h-10 cursor-pointer px-4 py-2 text-sm"
            >
              {displayedPhotoUrl ? t("Заменить фото") : t("Загрузить фото")}
            </label>
            {displayedPhotoUrl ? (
              <Button type="button" variant="ghost" className="min-h-10 px-3.5 py-2 text-sm" onClick={handleRemove}>{t("Удалить")}</Button>
            ) : null}
          </div>

          {effectiveError ? (
            <p role="alert" className="mt-2 text-sm font-bold text-danger-strong">
              {effectiveError}
            </p>
          ) : null}

          <label
            htmlFor={showPhotoId}
            className="mt-3.5 inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink"
          >
            <input
              id={showPhotoId}
              type="checkbox"
              name="showPhoto"
              defaultChecked={defaultShowPhoto}
              className="size-4.5 shrink-0 accent-accent"
            />
            <span>{t("Показывать фото всем по QR")}</span>
          </label>
        </div>
      </div>
    </div>
  );
}
