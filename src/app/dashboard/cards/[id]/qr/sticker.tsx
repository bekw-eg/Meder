import { Logo } from "@/components/brand";
import type { StickerLang } from "@/lib/sticker";

const STICKER_COPY: Record<
  StickerLang,
  {
    heading: string;
    namePrefix: (n: string) => string;
    scanHint: string;
    phonePrefix: string;
    footer: string;
  }
> = {
  bilingual: {
    heading: "Көмек керек пе? · Нужна помощь?",
    namePrefix: (n) => `${n}`,
    scanHint: "Камераны бағыттаңыз · Наведите камеру — инструкция и контакт",
    phonePrefix: "Тел:",
    footer: "Жедел жәрдем / Скорая 103 · 112",
  },
  ru: {
    heading: "Нужна помощь?",
    namePrefix: (n) => `Меня зовут ${n}`,
    scanHint: "Наведите камеру телефона — там инструкция и номер родителя",
    phonePrefix: "Не открывается? Звоните:",
    footer: "Скорая 103 · 112",
  },
  kk: {
    heading: "Көмек керек пе?",
    namePrefix: (n) => `Менің атым ${n}`,
    scanHint: "Телефон камерасын бағыттаңыз — нұсқаулық пен ата-ана нөмірі",
    phonePrefix: "Ашылмаса, қоңырау шалыңыз:",
    footer: "Жедел жәрдем 103 · 112",
  },
};

export function Sticker({
  svg,
  size,
  name,
  phone,
  lang,
}: {
  svg: string;
  size: "large" | "small";
  name: string | null;
  phone: string | null;
  lang: StickerLang;
}) {
  const large = size === "large";
  const copy = STICKER_COPY[lang];
  return (
    <div
      className={`flex flex-col items-center justify-center break-inside-avoid rounded-[4mm] border-[0.6mm] border-black bg-white text-center text-black ${
        large ? "w-[70mm] gap-[1.8mm] p-[3.5mm]" : "w-[58mm] gap-[.5mm] px-[2.2mm] py-[1.8mm]"
      }`}
    >
      <div
        className={`flex w-full items-center justify-center gap-[1.5mm] rounded-[2mm] bg-[#b91c1c] text-white ${
          large ? "px-[2.5mm] py-[1.4mm]" : "px-[1.5mm] py-[0.8mm]"
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={large ? "size-[4.2mm] shrink-0" : "size-[2.8mm] shrink-0"}
          fill="currentColor"
        >
          <path d="M8 2h4v6h6v4h-6v6H8v-6H2V8h6V2z" />
        </svg>
        <p className={`font-extrabold uppercase leading-tight ${large ? "text-[3.6mm]" : "text-[2.2mm]"}`}>
          {copy.heading}
        </p>
      </div>
      {name ? (
        <p className={`font-bold leading-tight ${large ? "text-[3.8mm]" : "text-[2.6mm]"}`}>{copy.namePrefix(name)}</p>
      ) : null}
      <div
        aria-hidden="true"
        className={large ? "w-[57mm]" : "w-[36mm]"}
        // SVG сгенерирован на сервере библиотекой qrcode из нашей же ссылки.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <p className={`font-semibold leading-tight ${large ? "text-[3.3mm]" : "text-[2.2mm]"}`}>{copy.scanHint}</p>
      {phone ? (
        <p className={`font-extrabold leading-tight ${large ? "text-[3.7mm]" : "text-[2.4mm]"}`}>
          {copy.phonePrefix} <span className="whitespace-nowrap">{phone}</span>
        </p>
      ) : null}
      <p className={`flex flex-wrap items-center justify-center gap-x-[1mm] font-bold ${large ? "text-[2.8mm]" : "text-[2mm]"}`}>
        {copy.footer}
        <Logo className={large ? "w-[15mm]" : "w-[10mm]"} />
      </p>
    </div>
  );
}
