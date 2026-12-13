"use client";

import { useState } from "react";
import { PhoneIcon } from "./icons";

/** Демо-кнопка звонка для /demo: показывает подсказку вместо реального набора номера. */
export function DemoCallButton({
  label,
  demoMessage,
}: {
  label: string;
  demoMessage: string;
}) {
  const [clicked, setClicked] = useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => setClicked(true)}
        className="sticker-btn sticker-btn-danger help-call"
      >
        <PhoneIcon className="size-6 shrink-0" />
        <span className="min-w-0 break-words">{label}</span>
      </button>
      {clicked ? (
        <p
          role="status"
          className="mt-2.5 rounded-2xl border-[1.5px] border-accent/30 bg-brand-soft p-4 font-semibold text-ink"
        >
          {demoMessage}
        </p>
      ) : null}
    </div>
  );
}
