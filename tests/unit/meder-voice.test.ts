import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { COMMUNICATOR_ITEMS } from "@/lib/communicator";
import { LOCALES } from "@/lib/i18n";
import { createVoicePlayer, localVoice, voiceClips, voiceVersions } from "@/lib/meder-voice";

const voice = (lang: string, localService = true, preferred = false) =>
  ({ lang, localService, default: preferred }) as SpeechSynthesisVoice;

describe("Meder Voice", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** A browser whose device voices never speak, with a recorded pack behind a slow network. */
  function stubBrowser(voices: SpeechSynthesisVoice[], download: number) {
    vi.useFakeTimers();
    const speak = vi.fn();
    const start = vi.fn();
    const fetchPack = vi.fn((url: string, init: RequestInit) => {
      void url;
      void init;
      return new Promise((resolve) => setTimeout(
        () => resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }), download,
      ));
    });
    vi.stubGlobal("SpeechSynthesisUtterance", class {});
    vi.stubGlobal("fetch", fetchPack);
    vi.stubGlobal("AudioContext", class {
      destination = {};
      resume = async () => {};
      close = async () => {};
      decodeAudioData = async () => ({});
      createBufferSource = () => ({ connect() {}, disconnect() {}, start });
    });
    vi.stubGlobal("window", {
      speechSynthesis: { getVoices: () => voices, cancel: vi.fn(), speak },
      setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
      clearTimeout: (id: number) => clearTimeout(id),
    });
    return { speak, start, fetchPack };
  }

  it("changes the address of a pack together with its content", () => {
    for (const locale of LOCALES) {
      const hash = createHash("sha256").update(readFileSync(`public/voice/${locale}.mp3`)).digest("hex");
      expect(voiceVersions[locale]).toBe(hash.slice(0, 8));
    }
  });

  it("waits for a silent device voice only once", async () => {
    const { speak, start } = stubBrowser([voice("ru-RU")], 10);
    const player = createVoicePlayer(vi.fn());
    player.play("ru", ["drink"]);
    await vi.advanceTimersByTimeAsync(2400);
    expect(start).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(start).toHaveBeenLastCalledWith(0, voiceClips.ru.drink.start, voiceClips.ru.drink.duration);
    player.play("ru", ["help"]);
    await vi.advanceTimersByTimeAsync(20);
    expect(start).toHaveBeenLastCalledWith(0, voiceClips.ru.help.start, voiceClips.ru.help.duration);
    expect(speak).toHaveBeenCalledTimes(1);
    player.dispose();
  });

  it("keeps a slow download, so a retry plays without a second request", async () => {
    const { start, fetchPack } = stubBrowser([], 12_000);
    const update = vi.fn();
    const player = createVoicePlayer(update);
    player.play("kk", ["drink"]);
    await vi.advanceTimersByTimeAsync(8000);
    expect(update).toHaveBeenLastCalledWith("error");
    player.play("kk", ["drink"]);
    await vi.advanceTimersByTimeAsync(4100);
    expect(start).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenLastCalledWith("drink");
    expect(fetchPack).toHaveBeenCalledTimes(1);
    player.dispose();
  });

  it("prepares a pack only when the device has no voice for the language", async () => {
    const { fetchPack } = stubBrowser([voice("ru-RU")], 10);
    const player = createVoicePlayer(vi.fn());
    player.prepare("kk")();
    player.prepare("ru");
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchPack).not.toHaveBeenCalled();
    player.prepare("kk");
    await vi.advanceTimersByTimeAsync(2000);
    player.prepare("kk");
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchPack.mock.calls.map(([url]) => url)).toEqual([`/voice/kk.mp3?v=${voiceVersions.kk}`]);
    player.dispose();
  });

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
