"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <div className="sticker-card p-6 sm:p-8" role="alert">
        <h1 className="font-display text-2xl text-ink sm:text-3xl">Не удалось загрузить страницу</h1>
        <p className="mt-3 text-base leading-relaxed text-ink-2">
          Произошла временная ошибка. Попробуйте обновить экран. Если человеку рядом нужна срочная помощь,
          позвоните 103 или 112.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button type="button" variant="primary" onClick={() => retry()}>
            Попробовать снова
          </Button>
          <Link href="/" className="sticker-btn sticker-btn-secondary">
            На главную
          </Link>
        </div>
      </div>
    </main>
  );
}
