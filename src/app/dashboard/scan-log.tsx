import { formatAstana } from "@/lib/time";

export interface ScanRow {
  id: string;
  scanned_at: string;
  access_level: "public" | "medic";
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
  user_agent_short: string | null;
  cardName?: string;
}

/** Журнал открытий карточки. Время — по Астане. */
export function ScanLog({ rows, showCard = false }: { rows: ScanRow[]; showCard?: boolean }) {
  if (rows.length === 0) {
    return <p className="rounded-xl bg-surface p-4 text-muted">Карточку ещё никто не открывал.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[34rem] text-left">
        <caption className="sr-only">Журнал открытий карточки</caption>
        <thead className="bg-surface text-sm">
          <tr>
            <th scope="col" className="px-3 py-2">Когда (Астана)</th>
            {showCard ? <th scope="col" className="px-3 py-2">Карточка</th> : null}
            <th scope="col" className="px-3 py-2">Доступ</th>
            <th scope="col" className="px-3 py-2">Где</th>
            <th scope="col" className="px-3 py-2">Устройство</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-line">
              <td className="whitespace-nowrap px-3 py-2">{formatAstana(row.scanned_at)}</td>
              {showCard ? <td className="px-3 py-2">{row.cardName}</td> : null}
              <td className="px-3 py-2">
                {row.access_level === "medic" ? (
                  <span className="font-semibold text-danger-strong">медик (ПИН)</span>
                ) : (
                  "публичный"
                )}
              </td>
              <td className="px-3 py-2">
                {row.lat !== null && row.lng !== null ? (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${row.lat}&mlon=${row.lng}#map=17/${row.lat}/${row.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-brand-strong underline underline-offset-4"
                  >
                    на карте{row.accuracy_m ? ` (±${Math.round(row.accuracy_m)} м)` : ""}
                  </a>
                ) : (
                  <span className="text-muted">не передано</span>
                )}
              </td>
              <td className="px-3 py-2 text-muted">{row.user_agent_short ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
