"use client";

import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";
import type { CommunicatorItem } from "@/lib/communicator";
import { fmt } from "@/lib/i18n";
import type { CommunicatorLabels } from "@/lib/i18n/dictionaries";
import { CommunicatorIcon } from "./communicator-icons";
import { StickyActionBar } from "./layout";
import { Button } from "./ui";

const dialogClass =
  "communicator-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-paper";

type CommunicatorProps = {
  items: readonly CommunicatorItem[];
  labels: CommunicatorLabels;
};

const OpenCommunicator = createContext<(trigger: HTMLButtonElement) => void>(() => {});

export function CommunicatorTrigger({ label, className }: { label: string; className: string }) {
  const open = useContext(OpenCommunicator);
  return (
    <Button
      type="button"
      variant="secondary"
      aria-haspopup="dialog"
      onClick={(event) => open(event.currentTarget)}
      className={`touch-manipulation ${className}`}
    >
      <CommunicatorIcon item="yes" className="size-5 shrink-0" />
      <span className="min-w-0 text-balance">{label}</span>
    </Button>
  );
}

export function CommunicatorDialog({
  items,
  labels,
  ownerHint,
  children,
}: CommunicatorProps & { ownerHint: string; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  function open(trigger: HTMLButtonElement) {
    const dialog = dialogRef.current;
    if (!dialog) return;
    triggerRef.current = trigger;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  return (
    <OpenCommunicator.Provider value={open}>
      {children}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClose={() => triggerRef.current?.focus()}
        className={dialogClass}
      >
        <div className="mx-auto w-full max-w-xl px-4 py-5 sm:py-6">
          <Communicator
            items={items}
            labels={labels}
            ownerHint={ownerHint}
            dialogTitleId={titleId}
            closeButton={
              <Button
                type="button"
                variant="ghost"
                className="shrink-0 touch-manipulation px-3.5 text-sm"
                onClick={() => dialogRef.current?.close()}
              >
                {labels.close}
              </Button>
            }
          />
        </div>
      </dialog>
    </OpenCommunicator.Provider>
  );
}

export function Communicator({
  items,
  labels,
  ownerHint,
  dialogTitleId,
  closeButton,
}: CommunicatorProps & { ownerHint?: string; dialogTitleId?: string; closeButton?: ReactNode }) {
  const [selected, setSelected] = useState<CommunicatorItem[]>([]);
  const gridId = useId();
  const presentationTitleId = useId();
  const presentationRef = useRef<HTMLDialogElement>(null);
  const showRef = useRef<HTMLButtonElement>(null);
  const Heading = dialogTitleId ? "h2" : "h1";

  function toggle(item: CommunicatorItem) {
    setSelected((current) =>
      current.includes(item) ? current.filter((choice) => choice !== item) : [...current, item],
    );
  }

  function focusTile(item: CommunicatorItem) {
    document.getElementById(`${gridId}-${item}`)?.focus();
  }

  function show() {
    const dialog = presentationRef.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  return (
    <>
      <div className={`flex items-center justify-between gap-3 ${dialogTitleId ? "sticky top-0 z-20 bg-paper py-2" : ""}`}>
        <Heading id={dialogTitleId} className="font-display text-2xl text-ink sm:text-3xl">
          {labels.title}
        </Heading>
        {closeButton}
      </div>
      <p className="mt-2 text-base font-medium text-ink-2">{labels.hint}</p>
      {ownerHint ? (
        <p className="mt-3 rounded-xl border border-rule bg-paper-2 p-3 text-sm font-semibold break-words text-ink">
          {ownerHint}
        </p>
      ) : null}

      <ul className="communication-grid mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        {items.map((item) => {
          const position = selected.indexOf(item) + 1;
          return (
            <li key={item} className="min-w-0">
              <button
                id={`${gridId}-${item}`}
                type="button"
                aria-pressed={position > 0}
                onClick={() => toggle(item)}
                className="sticker-card relative flex min-h-25 w-full cursor-pointer touch-manipulation flex-col items-center justify-center gap-2 p-2.5 text-ink select-none transition-colors hover:border-accent active:bg-paper-2 aria-pressed:border-accent aria-pressed:bg-brand-soft"
              >
                {position > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-ink text-xs font-bold text-paper"
                  >
                    {position}
                  </span>
                ) : null}
                <CommunicatorIcon item={item} className="size-10 shrink-0 sm:size-12" />
                <span className="text-center text-base font-bold leading-tight break-words">{labels.items[item]}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <StickyActionBar className="communication-actions">
        {selected.length > 0 ? (
          <ol
            aria-label={labels.selection}
            role="list"
            className="mb-2.5 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto overscroll-contain p-1"
          >
            {selected.map((item, index) => (
              <li key={item} className="max-w-full">
                <button
                  type="button"
                  aria-label={fmt(labels.remove, { item: labels.items[item] })}
                  onClick={() => {
                    focusTile(item);
                    toggle(item);
                  }}
                  className="sticker-btn sticker-btn-ghost max-w-full touch-manipulation px-2.5 py-1.5 text-sm"
                >
                  <span aria-hidden="true">{index + 1}.</span>
                  <span className="min-w-0 break-words">{labels.items[item]}</span>
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ol>
        ) : null}
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="ghost"
            disabled={selected.length === 0}
            onClick={() => {
              focusTile(selected[0]);
              setSelected([]);
            }}
            className="touch-manipulation px-2.5"
          >
            {labels.clear}
          </Button>
          <Button
            ref={showRef}
            type="button"
            aria-haspopup="dialog"
            disabled={selected.length === 0}
            onClick={show}
            className="touch-manipulation px-2.5"
          >
            {labels.show}
          </Button>
        </div>
      </StickyActionBar>

      <dialog
        ref={presentationRef}
        aria-labelledby={presentationTitleId}
        onClose={() => showRef.current?.focus()}
        className={dialogClass}
      >
        <div className="mx-auto w-full max-w-xl px-4 py-5 sm:py-6">
          <h2 id={presentationTitleId} className="sr-only">
            {labels.presentation}
          </h2>
          <div className="sticky top-0 z-10 mb-4 flex justify-end bg-paper py-2">
            <Button
              type="button"
              variant="secondary"
              className="touch-manipulation"
              onClick={() => presentationRef.current?.close()}
            >
              {labels.back}
            </Button>
          </div>
          <ol className="space-y-3.5" role="list">
            {selected.map((item) => (
              <li key={item} className="sticker-card flex flex-col items-center gap-3.5 p-5 text-center sm:p-6">
                <CommunicatorIcon
                  item={item}
                  className={selected.length === 1 ? "size-44 sm:size-56" : "size-28 sm:size-36"}
                />
                <p className="font-display max-w-full text-3xl break-words sm:text-4xl">{labels.items[item]}</p>
              </li>
            ))}
          </ol>
        </div>
      </dialog>
    </>
  );
}
