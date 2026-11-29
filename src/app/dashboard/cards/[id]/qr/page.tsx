import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, ButtonLink } from "@/components/ui";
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
    <div className="space-y-9">
      <div className="no-print">
        <ButtonLink href="/dashboard" variant="ghost" className="min-h-10 px-4 py-1.5 text-sm">
          ← Мои карточки
        </ButtonLink>
        <h1 className="font-display mt-5 text-2xl text-ink sm:text-3xl">QR для печати: {card.person_name}</h1>
        <p className="mt-2 max-w-2xl text-base font-medium text-muted">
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
          <h2 id="print-title" className="font-display text-xl text-ink">
            Печать
          </h2>
          <nav aria-label="Макет печати" className="flex flex-wrap gap-2.5">
            <Link
              href={`/dashboard/cards/${card.id}/qr`}
              aria-current={!sheet ? "page" : undefined}
              className={`sticker-btn min-h-11 px-4 py-1.5 text-sm ${
                !sheet ? "sticker-btn-ink" : "sticker-btn-secondary"
              }`}
            >
              Одна наклейка 7 см
            </Link>
            <Link
              href={`/dashboard/cards/${card.id}/qr?layout=sheet`}
              aria-current={sheet ? "page" : undefined}
              className={`sticker-btn min-h-11 px-4 py-1.5 text-sm ${
                sheet ? "sticker-btn-ink" : "sticker-btn-secondary"
              }`}
            >
              Лист A4: 12 наклеек
            </Link>
          </nav>
        </div>

        <div className="print-area sticker-card overflow-x-auto bg-paper-2 p-5 sm:p-7">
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
          <a href={`/dashboard/cards/${card.id}/qr/png`} className="sticker-btn sticker-btn-secondary">
            Скачать PNG (1200 × 1200)
          </a>
        </div>
        <p className="no-print text-sm font-medium text-muted">
          PDF: нажмите «Печать» и выберите «Сохранить как PDF» в списке принтеров.
          После печати обязательно проверьте наклейку камерой телефона.
        </p>
      </section>

      <section aria-labelledby="link-title" className="no-print sticker-rule pt-7">
        <h2 id="link-title" className="font-display text-xl text-ink">
          Ссылка в коде
        </h2>
        <p className="sticker-card sticker-hover mt-3 break-all bg-paper-3 p-4 font-mono text-sm font-bold text-ink">
          {url}
        </p>
      </section>

      <section aria-labelledby="manage-title" className="no-print sticker-rule space-y-4 pt-7">
        <h2 id="manage-title" className="font-display text-xl text-ink">
          Если наклейку потеряли или украли
        </h2>
        <QrControls cardId={card.id} isActive={card.is_active} />
      </section>
    </div>
  );
}
