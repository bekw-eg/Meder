import { afterEach, describe, expect, it, vi } from "vitest";
import { COMMUNICATOR_ITEMS } from "@/lib/communicator";
import { LOCALES } from "@/lib/i18n";
import { createVoicePlayer, localVoice, voiceClips } from "@/lib/meder-voice";

const voice = (lang: string, localService = true, preferred = false) =>
  ({ lang, localService, default: preferred }) as SpeechSynthesisVoice;

describe("Meder Voice", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses local voices only and prefers the requested regional variant", () => {
    const voices = [voice("en-GB", true, true), voice("kk-KZ", false), voice("en_US"), voice("ru")];
    expect(localVoice(voices, "en")).toBe(voices[2]);
    expect(localVoice(voices, "ru")).toBe(voices[3]);
    expect(localVoice(voices, "kk")).toBeUndefined();
    expect(localVoice([voice("kk")], "kk")?.lang).toBe("kk");
    expect(localVoice([], "en")).toBeUndefined();
  });

  it("has distinct, contiguous clips with pronounceable text for each picture", () => {
    for (const locale of LOCALES) {
      let end = 0;
      const clips = voiceClips[locale];
      expect(Object.keys(clips)).toEqual([...COMMUNICATOR_ITEMS]);
      for (const item of COMMUNICATOR_ITEMS) {
        const clip = clips[item];
        expect(clip.text).toMatch(/^[^/()]+[.!?]$/);
        expect(clip.start).toBeCloseTo(end, 4);
        expect(clip.duration).toBeGreaterThan(0.4);
        end = clip.start + clip.duration;
      }
    }
  });

  it("speaks in selection order, ignores stale completions and cancels on teardown", () => {
    const utterances: SpeechSynthesisUtterance[] = [];
    class Utterance {
      constructor(public text: string) {}
    }
    vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
    const synth = {
      getVoices: () => [voice("ru-RU"), voice("kk-KZ")],
      cancel: vi.fn(),
      speak: (message: SpeechSynthesisUtterance) => utterances.push(message),
    };
    vi.stubGlobal("window", { speechSynthesis: synth, setTimeout, clearTimeout });
    const update = vi.fn();
    const player = createVoicePlayer(update);
    player.play("ru", ["help", "drink"]);
    const stale = utterances[0].onend!.bind(utterances[0]);
    player.play("kk", ["drink", "yes"]);
    stale({} as SpeechSynthesisEvent);
    expect(utterances.map(u => u.text)).toEqual(["Помогите мне, пожалуйста.", "Су ішкім келеді."]);
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    utterances[1].onend!({} as SpeechSynthesisEvent);
    expect(utterances[2].text).toBe("Иә.");
    expect(utterances[2].lang).toBe("kk-KZ");
    player.stop();
    expect(update).toHaveBeenLastCalledWith(null);
    expect(utterances[2].onend).toBeNull();
    player.play("ru", ["tired"]);
    player.dispose();
    expect(synth.cancel).toHaveBeenCalledTimes(3);
  });
});
