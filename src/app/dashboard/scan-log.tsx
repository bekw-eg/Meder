import type { ScanAccessLevel } from "@/lib/card-view";
import { formatDuration } from "@/lib/seizure";
import { formatAstana } from "@/lib/time";

export interface ScanRow {
  id: string;
  scanned_at: string;
  access_level: ScanAccessLevel;
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
  contact_called_at?: string | null;
  emergency_called_at?: string | null;
  seizure_started_at?: string | null;
  seizure_overdue_at?: string | null;
  seizure_duration_s?: number | null;
  user_agent_short: string | null;
  via?: string | null;
  cardName?: string;
}

/** Журнал открытий карточки. Время — по Астане. */
export function ScanLog({ rows, showCard = false }: { rows: ScanRow[]; showCard?: boolean }) {
  if (rows.length === 0) {
    return (
      <p className="sticker-card p-5 font-semibold text-muted">
        Карточку ещё никто не открывал.
      </p>
    );
  }
  return (
    <div className="sticker-card overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left">
        <caption className="sr-only">Журнал открытий карточки</caption>
        <thead className="border-b border-rule bg-paper-2 text-sm font-bold text-ink">
          <tr>
            <th scope="col" className="px-4 py-3">Когда (Астана)</th>
            {showCard ? <th scope="col" className="px-4 py-3">Карточка</th> : null}
            <th scope="col" className="px-4 py-3">Доступ</th>
            <th scope="col" className="px-4 py-3">Где</th>
            <th scope="col" className="px-4 py-3">Устройство</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-rule">
              <td className="whitespace-nowrap px-4 py-3 font-semibold">{formatAstana(row.scanned_at)}</td>
              {showCard ? <td className="px-4 py-3 font-bold">{row.cardName}</td> : null}
              <td className="px-4 py-3">
                {row.access_level === "emergency" ? (
                  <span className="inline-flex rounded-full border border-danger bg-danger-soft px-2.5 py-0.5 text-xs font-extrabold text-danger-strong">
                    экстренный доступ
                  </span>
                ) : row.access_level === "medic" ? (
                  <span className="inline-flex rounded-full border border-accent/30 bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-accent-deep">
                    медик (ПИН)
                  </span>
                ) : (
                  <span className="inline-flex rounded-full border border-success/35 bg-success-soft px-2.5 py-0.5 text-xs font-bold text-ink">
                    публичный
                  </span>
                )}
                {row.contact_called_at || row.emergency_called_at || row.seizure_started_at || row.via === "nfc" ? (
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    {row.contact_called_at ? (
                      <span className="inline-flex rounded-full border border-ink/25 bg-paper px-2.5 py-0.5 text-xs font-bold text-ink">
                        звонили контакту
                      </span>
                    ) : null}
                    {row.emergency_called_at ? (
                      <span className="inline-flex rounded-full border border-danger bg-danger-soft px-2.5 py-0.5 text-xs font-extrabold text-danger-strong">
                        вызов 103 / 112
                      </span>
                    ) : null}
                    {row.via === "nfc" ? (
                      <span className="inline-flex rounded-full border border-ink/25 bg-paper px-2.5 py-0.5 text-xs font-bold text-ink">
                        NFC
                      </span>
                    ) : null}
                    {row.seizure_started_at ? (
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-extrabold ${
                          row.seizure_overdue_at
                            ? "border-danger bg-danger-soft text-danger-strong"
                            : "border-ink/25 bg-paper text-ink"
                        }`}
                      >
                        приступ
                        {row.seizure_duration_s != null ? ` ${formatDuration(row.seizure_duration_s)}` : ""}
                        {row.seizure_overdue_at ? " · дольше порога" : ""}
                      </span>
                    ) : null}
                  </span>
                ) : null}
              </td>
              <td className="px-4 py-3">
                {row.lat !== null && row.lng !== null ? (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${row.lat}&mlon=${row.lng}#map=17/${row.lat}/${row.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-accent"
                  >
                    на карте{row.accuracy_m ? ` (±${Math.round(row.accuracy_m)} м)` : ""}
                  </a>
                ) : (
                  <span className="text-muted">не передано</span>
                )}
              </td>
              <td className="px-4 py-3 text-muted">{row.user_agent_short ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
