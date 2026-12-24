"""Rebuild the three static fallback tracks and their index, without network access.

Build-time only: pip install espeakng-loader==0.2.4 lameenc==1.9.0
Run python scripts/build-meder-voice.py. eSpeak NG (1.52) synthesizes only the
fixed phrases below. The application never receives the synthesizer or a model.
"""

import ctypes as c
import hashlib
import json
import struct
from pathlib import Path

import espeakng_loader
import lameenc

ROOT = Path(__file__).resolve().parents[1]
VOICES = {"ru": "ru+f3", "kk": "kk+f3", "en": "en-us+f3"}
# Full utterances instead of reading abbreviations, slashes or gender suffixes.
PHRASES = {
    "pain": ("Мне больно.", "Ауырып тұр.", "It hurts."),
    "drink": ("Хочу пить.", "Су ішкім келеді.", "I'm thirsty."),
    "toilet": ("Хочу в туалет.", "Дәретханаға барғым келеді.", "I need the toilet."),
    "home": ("Хочу домой.", "Үйге қайтқым келеді.", "I want to go home."),
    "parent": ("Позовите маму или папу.", "Анамды немесе әкемді шақырыңызшы.", "Please get my mum or dad."),
    "loud": ("Слишком шумно.", "Мұнда тым шулы.", "It's too noisy."),
    "exit": ("Хочу выйти.", "Сыртқа шыққым келеді.", "I want to leave."),
    "scared": ("Мне страшно.", "Қорқып тұрмын.", "I'm scared."),
    "tired": ("Мне нужно отдохнуть.", "Шаршадым.", "I'm tired."),
    "yes": ("Да.", "Иә.", "Yes."),
    "no": ("Нет.", "Жоқ.", "No."),
    "wait": ("Подождите, пожалуйста.", "Күте тұрыңызшы.", "Please wait."),
    "help": ("Помогите мне, пожалуйста.", "Маған көмектесіңізші.", "Please help me."),
}

lib = espeakng_loader.load_library()
data = Path(espeakng_loader.get_data_path()).parent
rate = lib.espeak_Initialize(2, 0, str(data).encode(), 0)  # synchronous, no playback
if rate <= 0:
    raise RuntimeError("Could not initialize eSpeak NG")
samples = bytearray()


@c.CFUNCTYPE(c.c_int, c.c_void_p, c.c_int, c.c_void_p)
def collect(wav, count, events):
    if wav and count:
        samples.extend(c.string_at(wav, count * 2))
    return 0


lib.espeak_SetSynthCallback(collect)
lib.espeak_SetParameter(1, 148, 0)  # words per minute
lib.espeak_SetParameter(2, 88, 0)   # amplitude


def synthesize(text):
    samples.clear()
    buf = text.encode("utf-8") + b"\0"
    if lib.espeak_Synth(buf, c.c_size_t(len(buf)), 0, 1, 0, 1, None, None):
        raise RuntimeError(text)
    # Trim excess silence but leave a guard on each side for MP3 decoder delay.
    pcm = memoryview(samples).cast("h")
    last = next(i for i in reversed(range(len(pcm))) if abs(pcm[i]) > 60)
    pad = bytes(2 * (rate // 10))
    return pad + bytes(samples[:2 * (last + 1)]) + pad + pad


def build():
    folder = ROOT / "public" / "voice"
    folder.mkdir(exist_ok=True)
    tracks = {}
    for index, (locale, voice) in enumerate(VOICES.items()):
        if lib.espeak_SetVoiceByName(voice.encode()):
            raise RuntimeError(voice)
        track = bytearray()
        clips = {}
        for item, translations in PHRASES.items():
            text = translations[index]
            clip = synthesize(text)
            if len(clip) < rate or max(abs(v[0]) for v in struct.iter_unpack("<h", clip)) < 500:
                raise ValueError(text)
            clips[item] = dict(text=text, start=round(len(track) / (2 * rate), 5),
                               duration=round(len(clip) / (2 * rate), 5))
            track.extend(clip)
        enc = lameenc.Encoder()
        enc.set_in_sample_rate(rate)
        enc.set_channels(1)
        enc.set_bit_rate(64)
        enc.set_quality(2)
        mp3 = enc.encode(bytes(track)) + enc.flush()
        (folder / (locale + ".mp3")).write_bytes(mp3)
        tracks[locale] = clips
        # Copy the hash to voiceVersions in src/lib/meder-voice.ts: browsers cache by it.
        print(locale, len(clips), "clips,", len(mp3), "bytes,", hashlib.sha256(mp3).hexdigest()[:8])
    with (ROOT / "src/lib/voice-clips.json").open("w", encoding="utf-8", newline="\n") as out:
        json.dump(tracks, out, ensure_ascii=False, indent=2)
        out.write("\n")


if __name__ == "__main__":
    build()
