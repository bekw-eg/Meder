"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { CommunicatorItem } from "@/lib/communicator";
import { isLocale, LOCALE_NAMES, LOCALES, type Locale } from "@/lib/i18n";
import type { CommunicatorLabels } from "@/lib/i18n/dictionaries";
import { createVoicePlayer, type Playback } from "@/lib/meder-voice";
import { Button } from "./ui";
import { Icon } from "./ui/icon";

const preference = "meder.voice.onTap";
const noopSubscribe = () => () => {};
function readOnTap() {
  try {
    return localStorage.getItem(preference) !== "off";
  } catch {
    return true;
  }
}

export function useMederVoice(locale: Locale, dialog?: RefObject<HTMLDialogElement | null>) {
  const player = useRef<ReturnType<typeof createVoicePlayer> | null>(null);
  const [current, setCurrent] = useState<Playback>(null);
  const [language, setLanguage] = useState<Locale | null>(null);
  const [manualOnTap, setManualOnTap] = useState<boolean | null>(null);
  const saved = useSyncExternalStore(noopSubscribe, readOnTap, () => true);
  const onTap = manualOnTap ?? saved;
  const spoken = language ?? locale;
  // On a card the communicator exists long before anyone opens it.
  const [opened, setOpened] = useState(!dialog);

  useEffect(() => {
    const instance = createVoicePlayer(setCurrent);
    player.current = instance;
    const editor = dialog?.current;
    // showModal() moves the focus inside.
    const onOpen = () => setOpened(true);
    function onVisibility() {
      if (document.hidden) instance.stop();
    }
    editor?.addEventListener("focusin", onOpen);
    editor?.addEventListener("close", instance.stop);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", instance.stop);
    return () => {
      editor?.removeEventListener("focusin", onOpen);
      editor?.removeEventListener("close", instance.stop);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", instance.stop);
      instance.dispose();
      player.current = null;
    };
  }, [dialog]);

  useEffect(() => {
    if (opened && onTap) return player.current?.prepare(spoken);
  }, [dialog, opened, onTap, spoken]);

  function stop() {
    player.current?.stop();
  }

  return {
    onTap,
    language: spoken,
    current,
    playing: current !== null && current !== "error",
    stop,
    play(items: readonly CommunicatorItem[]) {
      player.current?.play(spoken, items);
    },
    toggle() {
      stop();
      setManualOnTap(!onTap);
      try {
        localStorage.setItem(preference, onTap ? "off" : "on");
      } catch {
        // Keep the switch usable in private or embedded browsers.
      }
    },
    changeLanguage(value: string) {
      if (!isLocale(value)) return;
      stop();
      setLanguage(value);
    },
  };
}

type VoiceProps = {
  voice: ReturnType<typeof useMederVoice>;
  labels: CommunicatorLabels["voice"];
};

export function VoiceSettings({ voice, labels }: VoiceProps) {
  return (
    <div className="voice-settings">
      <button type="button" role="switch" aria-checked={voice.onTap} onClick={voice.toggle}
        className="flex flex-1 cursor-pointer items-center gap-2 text-left">
        <span>
          <span className="flex items-center gap-2 font-display text-lg">
            Meder Voice
            <span aria-hidden="true" className="voice-switch" />
          </span>
          <span className="block text-sm font-medium text-muted">{labels.onTap}</span>
        </span>
      </button>
      <label className="relative flex items-center">
        <span className="sr-only">{labels.language}</span>
        <select aria-label={labels.language} value={voice.language} onChange={e => voice.changeLanguage(e.target.value)}
          className="min-h-12 cursor-pointer appearance-none rounded-control border border-rule bg-surface pr-8 pl-3 font-semibold text-ink">
          {LOCALES.map(code => <option key={code} value={code} lang={code}>{LOCALE_NAMES[code]}</option>)}
        </select>
        <Icon name="down" className="pointer-events-none absolute right-2 size-4" />
      </label>
    </div>
  );
}

export function VoiceButton({ voice, labels, items }: VoiceProps & { items: readonly CommunicatorItem[] }) {
  return (
    <Button type="button" variant={voice.playing ? "danger" : "secondary"} className="voice-button"
      disabled={!items.length} onClick={() => voice.playing ? voice.stop() : voice.play(items)}>
      {voice.playing ? <span aria-hidden className="size-3.5 shrink-0 rounded-xs bg-current" /> : <Icon name="speaker" />}
      {voice.playing ? labels.stop : labels.speak}
    </Button>
  );
}
