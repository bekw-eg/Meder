import type { CommunicatorItem } from "./communicator";
import type { Locale } from "./i18n";
import clips from "./voice-clips.json";

const languages = { ru: "ru-RU", kk: "kk-KZ", en: "en-US" };
type Clip = { text: string; start: number; duration: number };
export const voiceClips: Record<Locale, Record<CommunicatorItem, Clip>> = clips;

/** Начало SHA-256 файла: после пересборки фонограммы старая копия из кеша не подойдёт. */
export const voiceVersions: Record<Locale, string> = { ru: "c78c90d3", kk: "231ffa32", en: "c06e816b" };

export function localVoice(voices: SpeechSynthesisVoice[], locale: Locale): SpeechSynthesisVoice | undefined {
  const tag = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replaceAll("_", "-");
  const matches = voices.filter(v => v.localService && tag(v).split("-")[0] === locale);
  return matches.find(v => tag(v) === languages[locale].toLowerCase())
    ?? matches.find(v => v.default) ?? matches[0];
}

/** Never let the browser fall back to a different language or a network voice. */
function deviceVoices(): SpeechSynthesisVoice[] {
  try {
    if (typeof SpeechSynthesisUtterance !== "undefined") {
      return window.speechSynthesis.getVoices();
    }
  } catch {
    // Some embedded browsers expose the API but deny access to it.
  }
  return [];
}

export type Playback = CommunicatorItem | "error" | null;

function createContext(): AudioContext {
  try {
    // Safari otherwise mutes Web Audio while the iPhone ring switch is on silent.
    const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
    if (audioSession) audioSession.type = "playback";
  } catch {
    // Not available: the recorded phrase still plays at the media volume.
  }
  return new AudioContext();
}

/** One queue per communicator. A new request always replaces the previous one. */
export function createVoicePlayer(update: (state: Playback) => void) {
  // Start asynchronous enumeration on browsers whose first getVoices() returns [].
  // Always read it again on tap, including after a voiceschanged event.
  deviceVoices();
  let context: AudioContext | undefined;
  const files = new Map<Locale, Promise<ArrayBuffer>>();
  const tracks = new Map<Locale, Promise<AudioBuffer>>();
  // Languages whose device voice accepted a phrase but stayed silent.
  const silent = new Set<Locale>();
  let cancel: (() => void) | undefined;
  let generation = 0;

  function deviceVoice(locale: Locale) {
    return silent.has(locale) ? undefined : localVoice(deviceVoices(), locale);
  }

  function clear() {
    generation++;
    cancel?.();
    cancel = undefined;
  }

  // Fetch a complete language pack, never the user's individual choices.
  function file(locale: Locale) {
    let bytes = files.get(locale);
    if (!bytes) {
      bytes = fetch(`/voice/${locale}.mp3?v=${voiceVersions[locale]}`, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(30_000),
      }).then(response => {
        if (!response.ok) throw new Error("Voice track unavailable");
        return response.arrayBuffer();
      });
      files.set(locale, bytes);
      bytes.catch(() => files.delete(locale));
    }
    return bytes;
  }

  function track(locale: Locale, audio: AudioContext) {
    let buffer = tracks.get(locale);
    if (!buffer) {
      buffer = file(locale)
        .then(bytes => audio.decodeAudioData(bytes))
        .catch(error => {
          tracks.delete(locale);
          throw error;
        })
        // Decoding detaches the bytes, so they cannot be decoded again.
        .finally(() => files.delete(locale));
      tracks.set(locale, buffer);
    }
    return buffer;
  }

  function play(locale: Locale, items: readonly CommunicatorItem[]) {
    clear();
    const request = generation;
    let voice = deviceVoice(locale);
    let index = 0;

    function fail() {
      if (request !== generation) return;
      clear();
      update("error");
    }

    async function recorded(clip: Clip) {
      let source: AudioBufferSourceNode | undefined;
      // On a slow network the download goes on, so the next tap can use it.
      let timeout = window.setTimeout(fail, 8000);
      cancel = () => {
        window.clearTimeout(timeout);
        if (source) {
          source.onended = null;
          source.disconnect();
        }
      };
      try {
        const audio = context ??= createContext();
        const [buffer] = await Promise.all([track(locale, audio), audio.resume()]);
        if (request !== generation) return;
        source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(audio.destination);
        source.onended = () => {
          window.clearTimeout(timeout);
          next();
        };
        source.start(0, clip.start, clip.duration);
        window.clearTimeout(timeout);
        timeout = window.setTimeout(fail, clip.duration * 1000 + 3000);
      } catch {
        fail();
      }
    }

    function next() {
      if (request !== generation) return;
      cancel = undefined;
      const item = items[index++];
      if (!item) {
        update(null);
        return;
      }
      update(item);
      const clip = voiceClips[locale][item];
      if (!voice) {
        void recorded(clip);
        return;
      }

      // Broken engines sometimes return a voice but never fire start/end.
      function fallback() {
        if (request !== generation) return;
        cancel?.();
        // Do not repeat the silent pause on every following tap.
        silent.add(locale);
        voice = undefined;
        void recorded(clip);
      }

      try {
        const utterance = new SpeechSynthesisUtterance(clip.text);
        utterance.lang = voice.lang.replaceAll("_", "-");
        utterance.voice = voice;
        utterance.rate = 0.95;
        let timer = window.setTimeout(fallback, 2500);
        function release() {
          window.clearTimeout(timer);
          utterance.onstart = utterance.onerror = utterance.onend = null;
        }
        cancel = () => {
          release();
          try {
            window.speechSynthesis.cancel();
          } catch {
            // Some webviews reject both speak() and cancel().
          }
        };
        utterance.onstart = () => {
          window.clearTimeout(timer);
          timer = window.setTimeout(fallback, 8000);
        };
        utterance.onend = () => {
          release();
          next();
        };
        utterance.onerror = fallback;
        window.speechSynthesis.speak(utterance);
      } catch {
        fallback();
      }
    }
    next();
  }

  return {
    play,
    /**
     * Load the pack while there is a network: most devices have no Kazakh voice.
     * Returns a function that cancels a load that has not started yet.
     */
    prepare(locale: Locale) {
      // Browsers report their voices shortly after the first request for them.
      const timer = window.setTimeout(() => {
        if (!deviceVoice(locale) && !tracks.has(locale)) file(locale).catch(() => {});
      }, 1000);
      return () => window.clearTimeout(timer);
    },
    stop() {
      clear();
      update(null);
    },
    dispose() {
      clear();
      files.clear();
      tracks.clear();
      void context?.close().catch(() => {});
    },
  };
}
