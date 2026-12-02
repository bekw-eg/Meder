"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { CommunicatorItem } from "@/lib/communicator";
import type { CommunicatorLabels } from "@/lib/i18n/dictionaries";
import { CommunicatorIcon } from "./communicator-icons";

/**
 * Коммуникатор: сетка крупных картинок на весь экран. Нажатие разворачивает
 * картинку, чтобы её было видно человеку рядом. Ничего не отправляет.
 */
export function Communicator({ items, labels }: { items: CommunicatorItem[]; labels: CommunicatorLabels }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<CommunicatorItem | null>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const bigRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<"open" | CommunicatorItem | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) {
      if (returnFocus.current === "open") openRef.current?.focus();
      returnFocus.current = null;
      return;
    }
    if (shown) {
      bigRef.current?.focus();
    } else if (returnFocus.current && returnFocus.current !== "open") {
      document.getElementById(`${titleId}-${returnFocus.current}`)?.focus();
      returnFocus.current = null;
    } else {
      titleRef.current?.focus();
    }
  }, [open, shown, titleId]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (shown) back();
      else close();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  function back() {
    returnFocus.current = shown;
    setShown(null);
  }

  function close() {
    returnFocus.current = "open";
    setShown(null);
    setOpen(false);
  }

  if (!open) {
    return (
      <button
        ref={openRef}
        type="button"
        onClick={() => setOpen(true)}
        className="sticker-btn sticker-btn-secondary min-h-16 w-full px-5 py-3 text-lg font-extrabold sm:text-xl"
      >
        <CommunicatorIcon item="yes" className="size-6 shrink-0" />
        <span>{labels.open}</span>
      </button>
    );
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="fixed inset-0 z-50 overflow-y-auto bg-paper">
      {shown ? (
        <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 py-6">
          <h2 id={titleId} className="sr-only">
            {labels.items[shown]}
          </h2>
          <button
            ref={bigRef}
            type="button"
            onClick={back}
            aria-label={`${labels.items[shown]}. ${labels.back}`}
            className="sticker-card flex flex-1 flex-col items-center justify-center gap-6 p-6 text-ink"
          >
            <CommunicatorIcon item={shown} className="size-48 sm:size-64" />
            <span className="font-display text-center text-4xl leading-tight sm:text-5xl">{labels.items[shown]}</span>
          </button>
          <button
            type="button"
            onClick={back}
            className="sticker-btn sticker-btn-ink mt-4 min-h-14 w-full text-lg font-extrabold"
          >
            {labels.back}
          </button>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-xl px-4 py-6">
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className="font-display text-xl text-ink sm:text-2xl">
            {labels.title}
          </h2>
          <p className="mt-1.5 font-medium text-ink-2">{labels.hint}</p>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items.map((item) => (
              <li key={item}>
                <button
                  id={`${titleId}-${item}`}
                  type="button"
                  onClick={() => setShown(item)}
                  className="sticker-card flex min-h-36 w-full cursor-pointer flex-col items-center justify-center gap-2.5 p-3 text-ink transition-colors hover:border-accent hover:bg-brand-soft"
                >
                  <CommunicatorIcon item={item} className="size-14" />
                  <span className="text-center text-lg font-bold leading-tight">{labels.items[item]}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={close}
            className="sticker-btn sticker-btn-ghost mt-5 min-h-14 w-full text-base font-bold"
          >
            {labels.close}
          </button>
        </div>
      )}
    </div>
  );
}
