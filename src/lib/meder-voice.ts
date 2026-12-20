import type { CommunicatorItem } from "./communicator";
import type { Locale } from "./i18n";
import clips from "./voice-clips.json";

const languages = { ru: "ru-RU", kk: "kk-KZ", en: "en-US" };
type Clip = { text: string; start: number; duration: number };
export const voiceClips: Record<Locale, Record<CommunicatorItem, Clip>> = clips;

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

/** One queue per communicator. A new request always replaces the previous one. */
export function createVoicePlayer(update: (state: Playback) => void) {
  // Start asynchronous enumeration on browsers whose first getVoices() returns [].
  // Always read it again on tap, including after a voiceschanged event.
  deviceVoices();
  let context: AudioContext | undefined;
  const tracks = new Map<Locale, Promise<AudioBuffer>>();
  let cancel: (() => void) | undefined;
  let generation = 0;

  function clear() {
    generation++;
    cancel?.();
    cancel = undefined;
  }

  // Fetch a complete language pack, never the user's individual choices.
  function track(locale: Locale, audio: AudioContext) {
    let buffer = tracks.get(locale);
    if (!buffer) {
      buffer = fetch(`/voice/${locale}.mp3`, { credentials: "omit", referrerPolicy: "no-referrer" })
        .then(response => {
          if (!response.ok) throw new Error("Voice track unavailable");
          return response.arrayBuffer();
        })
        .then(bytes => audio.decodeAudioData(bytes))
        .catch(error => {
          tracks.delete(locale);
          throw error;
        });
      tracks.set(locale, buffer);
    }
    return buffer;
  }

  function play(locale: Locale, items: readonly CommunicatorItem[]) {
    clear();
    const request = generation;
    let voice = localVoice(deviceVoices(), locale);
    let index = 0;

    function fail() {
      if (request !== generation) return;
      clear();
      update("error");
    }

    async function recorded(clip: Clip) {
      let source: AudioBufferSourceNode | undefined;
      const timeout = window.setTimeout(() => {
        tracks.delete(locale);
        fail();
      }, 8000);
      cancel = () => {
        window.clearTimeout(timeout);
        if (source) {
          source.onended = null;
          source.disconnect();
        }
      };
      try {
        const audio = context ??= new AudioContext();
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
    stop() {
      clear();
      update(null);
    },
    dispose() {
      clear();
      tracks.clear();
      void context?.close().catch(() => {});
    },
  };
}
