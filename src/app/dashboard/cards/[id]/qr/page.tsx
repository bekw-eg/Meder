import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui";
import { getOwnCardForQr } from "@/lib/owner-cards";
import { cardUrl, qrSvg } from "@/lib/qr";
import { PrintButton, QrControls } from "./qr-controls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "QR для печати" };

const DONE_MESSAGES: Record<string, string> = {
  created: "Карточка создана. Теперь распечатайте QR и проверьте его камерой телефона.",
  reissued: "Выпущен новый код. Старые наклейки больше не открывают карточку — распечатайте новые.",
  revoked: "QR отключён. По коду карточка больше не открывается.",
  activated: "QR снова работает.",
};

function Sticker({ svg, size }: { svg: string; size: "large" | "small" }) {
  const large = size === "large";
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[4mm] border-[0.6mm] border-black bg-white text-center text-black ${
        large ? "w-[70mm] gap-[2mm] p-[4mm]" : "w-[45mm] gap-[1mm] p-[2.5mm]"
      }`}
    >
      <p className={`font-extrabold uppercase leading-tight ${large ? "text-[5mm]" : "text-[3.2mm]"}`}>
        Нужна помощь?
      </p>
      <div
        aria-hidden="true"
        className={large ? "w-[56mm]" : "w-[36mm]"}
        // SVG сгенерирован на сервере библиотекой qrcode из нашей же ссылки.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <p className={`font-semibold leading-tight ${large ? "text-[3.6mm]" : "text-[2.4mm]"}`}>
        Наведите камеру телефона — там инструкция и номер родителя
      </p>
      <p className={`font-bold ${large ? "text-[3mm]" : "text-[2.2mm]"}`}>Meder</p>
    </div>
  );
}

export default async function QrPage({ params, searchParams }: PageProps<"/dashboard/cards/[id]/qr">) {
  const { id } = await params;
  const { done, layout } = await searchParams;
  const card = await getOwnCardForQr(id);
  if (!card) notFound();

  const url = cardUrl(card.public_code);
  const svg = await qrSvg(url);
  const sheet = layout === "sheet";
  const message = typeof done === "string" ? DONE_MESSAGES[done] : undefined;

  return (
    <div className="space-y-8">
      <div className="no-print">
        <Link href="/dashboard" className="font-semibold text-brand-strong underline-offset-4 hover:underline">
          ← Мои карточки
        </Link>
        <h1 className="mt-4 text-2xl font-bold">QR для печати: {card.person_name}</h1>
        <p className="mt-2 text-muted">
          На наклейке нет имени и диагноза — только код. Всё остальное человек увидит,
          когда отсканирует.
        </p>
      </div>

      {message ? (
        <div className="no-print">
          <Alert tone={done === "revoked" ? "info" : "success"}>{message}</Alert>
        </div>
      ) : null}

      {!card.is_active ? (
        <div className="no-print">
          <Alert>
            QR сейчас отключён: по этому коду карточка не откроется. Включите его ниже,
            прежде чем печатать.
          </Alert>
        </div>
      ) : null}

      <section aria-labelledby="print-title" className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <h2 id="print-title" className="text-xl font-bold">
            Печать
          </h2>
          <nav aria-label="Макет печати" className="flex gap-2">
            <Link
              href={`/dashboard/cards/${card.id}/qr`}
              aria-current={!sheet ? "page" : undefined}
              className={`rounded-lg px-3 py-2 font-semibold ${!sheet ? "bg-ink text-white" : "hover:bg-surface"}`}
            >
              Одна наклейка 7 см
            </Link>
            <Link
              href={`/dashboard/cards/${card.id}/qr?layout=sheet`}
              aria-current={sheet ? "page" : undefined}
              className={`rounded-lg px-3 py-2 font-semibold ${sheet ? "bg-ink text-white" : "hover:bg-surface"}`}
            >
              Лист A4: 12 наклеек
            </Link>
          </nav>
        </div>

        <div className="print-area overflow-x-auto rounded-2xl bg-surface p-4 print:bg-white print:p-0">
          {sheet ? (
            <div className="mx-auto grid w-max grid-cols-3 gap-[5mm]">
              {Array.from({ length: 12 }, (_, i) => (
                <Sticker key={i} svg={svg} size="small" />
              ))}
            </div>
          ) : (
            <div className="flex justify-center">
              <Sticker svg={svg} size="large" />
            </div>
          )}
        </div>

        <div className="no-print flex flex-wrap gap-3">
          <PrintButton />
          <a
            href={`/dashboard/cards/${card.id}/qr/png`}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border-2 border-brand px-5 font-semibold text-brand-strong hover:bg-brand-soft"
          >
            Скачать PNG (1200 × 1200)
          </a>
        </div>
        <p className="no-print text-sm text-muted">
          PDF: нажмите «Печать» и выберите «Сохранить как PDF» в списке принтеров.
          После печати обязательно проверьте наклейку камерой телефона.
        </p>
      </section>

      <section aria-labelledby="link-title" className="no-print">
        <h2 id="link-title" className="text-xl font-bold">
          Ссылка в коде
        </h2>
        <p className="mt-2 break-all rounded-xl bg-surface p-3 font-mono text-sm">{url}</p>
      </section>

      <section aria-labelledby="manage-title" className="no-print space-y-3">
        <h2 id="manage-title" className="text-xl font-bold">
          Если наклейку потеряли или украли
        </h2>
        <QrControls cardId={card.id} isActive={card.is_active} />
      </section>
    </div>
  );
}
