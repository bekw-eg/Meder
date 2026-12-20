"use client";

import { createContext, useContext, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import type { CommunicatorItem } from "@/lib/communicator";
import { fmt, type Locale } from "@/lib/i18n";
import type { CommunicatorLabels } from "@/lib/i18n/dictionaries";
import { voiceClips } from "@/lib/meder-voice";
import { CommunicatorIcon } from "./communicator-icons";
import { useMederVoice, VoiceButton, VoiceSettings } from "./meder-voice";
import { StickyActionBar } from "./layout";
import { Button } from "./ui";
import { Icon } from "./ui/icon";

const dialogClass =
  "communicator-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-paper";

type CommunicatorProps = {
  locale: Locale;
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
  locale,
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
            locale={locale}
            editor={dialogRef}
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
  locale,
  editor,
  items,
  labels,
  ownerHint,
  dialogTitleId,
  closeButton,
}: CommunicatorProps & {
  editor?: RefObject<HTMLDialogElement | null>;
  ownerHint?: string;
  dialogTitleId?: string;
  closeButton?: ReactNode;
}) {
  const [selected, setSelected] = useState<CommunicatorItem[]>([]);
  const voice = useMederVoice(locale, editor);
  const gridId = useId();
  const presentationTitleId = useId();
  const presentationRef = useRef<HTMLDialogElement>(null);
  const showRef = useRef<HTMLButtonElement>(null);
  const Heading = dialogTitleId ? "h2" : "h1";

  function toggle(item: CommunicatorItem) {
    if (voice.onTap && !selected.includes(item)) voice.play([item]);
    else voice.stop();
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
    voice.stop();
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
      <VoiceSettings voice={voice} labels={labels.voice} />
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
                className="press-feedback sticker-card relative flex min-h-25 w-full cursor-pointer touch-manipulation flex-col items-center justify-center gap-2 p-2.5 text-ink select-none aria-pressed:border-accent aria-pressed:bg-brand-soft"
              >
                {voice.current === item && <Icon name="speaker" className="absolute top-2.5 left-2.5 size-5" />}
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
        {voice.current === "error" && <p role="alert" className="mb-2 text-sm font-semibold text-danger-strong">{labels.voice.unavailable}</p>}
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
                  aria-current={voice.current === item ? "true" : undefined}
                  onClick={() => {
                    focusTile(item);
                    toggle(item);
                  }}
                  className="sticker-btn sticker-btn-ghost max-w-full touch-manipulation px-2.5 py-1.5 text-sm"
                >
                  {voice.current === item ? <Icon name="speaker" className="size-4" /> : <span aria-hidden="true">{index + 1}.</span>}
                  <span className="min-w-0 break-words">{labels.items[item]}</span>
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ol>
        ) : null}
        <div className="communication-controls">
          <Button
            type="button"
            variant="ghost"
            aria-label={labels.clear}
            title={labels.clear}
            disabled={selected.length === 0}
            onClick={() => {
              voice.stop();
              focusTile(selected[0]);
              setSelected([]);
            }}
            className="touch-manipulation px-2.5"
          >
            <Icon name="trash" />
            <span className="hidden sm:inline">{labels.clear}</span>
          </Button>
          <VoiceButton voice={voice} items={selected} labels={labels.voice} />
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
        onClose={() => {
          voice.stop();
          showRef.current?.focus();
        }}
        className={dialogClass}
      >
        <div className="mx-auto w-full max-w-xl px-4 py-5 sm:py-6">
          <h2 id={presentationTitleId} className="sr-only">
            {labels.presentation}
          </h2>
          <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center justify-between gap-2 bg-paper py-2">
            <Button
              type="button"
              variant="secondary"
              className="touch-manipulation px-2.5 text-sm"
              onClick={() => presentationRef.current?.close()}
            >
              {labels.back}
            </Button>
            <VoiceButton voice={voice} items={selected} labels={labels.voice} />
            {voice.current === "error" && <p role="alert" className="text-sm font-semibold text-danger-strong">{labels.voice.unavailable}</p>}
          </div>
          <ol className="space-y-3.5" role="list">
            {selected.map((item) => (
              <li key={item}>
                <button type="button" className="sticker-card voice-picture relative flex w-full cursor-pointer flex-col items-center gap-3.5 p-5 text-center sm:p-6"
                  aria-current={voice.current === item ? "true" : undefined}
                  aria-label={`${labels.voice.speak} · ${labels.items[item]}`}
                  onClick={() => voice.play([item])}>
                  <Icon name="speaker" className="absolute top-4 right-4 size-6 text-accent-deep" />
                  <CommunicatorIcon
                    item={item}
                    className={selected.length === 1 ? "size-44 sm:size-56" : "size-28 sm:size-36"}
                  />
                  <span className="font-display max-w-full text-3xl break-words sm:text-4xl">{labels.items[item]}</span>
                  {voice.language !== locale && (
                    <span lang={voice.language} className="text-xl font-semibold text-accent-deep">{voiceClips[voice.language][item].text}</span>
                  )}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </dialog>
    </>
  );
}
