import Link from "next/link";
import { Alert, ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { ScanLog, type ScanRow } from "./scan-log";

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const { supabase } = await requireUser();
  const params = await searchParams;

  const [{ data: cards, error }, { data: scans }] = await Promise.all([
    supabase
      .from("cards")
      .select("id, person_name, public_code, is_active, pin_hash, updated_at")
      .order("created_at", { ascending: true }),
    supabase
      .from("scan_log")
      .select("id, scanned_at, access_level, lat, lng, accuracy_m, user_agent_short, cards (person_name)")
      .order("scanned_at", { ascending: false })
      .limit(20),
  ]);

  if (error) throw new Error("Не удалось загрузить карточки");

  const scanRows: ScanRow[] = (scans ?? []).map(({ cards: card, ...row }) => ({
    ...row,
    cardName: card?.person_name ?? "",
  }));

  return (
    <div className="space-y-10">
      {params.deleted ? <Alert tone="success">Карточка удалена вместе с журналом.</Alert> : null}
      {params.password === "changed" ? <Alert tone="success">Пароль изменён.</Alert> : null}

      <section aria-labelledby="cards-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 id="cards-title" className="text-2xl font-bold">
            Мои карточки
          </h1>
          <ButtonLink href="/dashboard/cards/new">+ Создать карточку</ButtonLink>
        </div>

        {cards && cards.length > 0 ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {cards.map((card) => (
              <li key={card.id} className="rounded-2xl border-2 border-line p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-xl font-bold">{card.person_name}</h2>
                  {card.is_active ? (
                    <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-sm font-semibold text-brand-strong">
                      QR активен
                    </span>
                  ) : (
                    <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-sm font-semibold text-danger-strong">
                      QR отключён
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted">{card.pin_hash ? "ПИН для медика задан" : "ПИН для медика не задан"}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <ButtonLink href={`/dashboard/cards/${card.id}/edit`} variant="secondary" className="min-h-11">
                    Изменить и журнал
                  </ButtonLink>
                  <ButtonLink href={`/dashboard/cards/${card.id}/qr`} variant="secondary" className="min-h-11">
                    QR и печать
                  </ButtonLink>
                  {card.is_active ? (
                    <ButtonLink href={`/c/${card.public_code}`} variant="ghost" className="min-h-11" target="_blank">
                      Как видят по QR ↗
                    </ButtonLink>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 rounded-2xl bg-surface p-6">
            <p className="text-lg">
              Карточек пока нет. Создайте первую — это займёт около 5 минут.
            </p>
            <Link href="/dashboard/cards/new" className="mt-2 inline-block font-semibold text-brand-strong underline underline-offset-4">
              Создать карточку
            </Link>
          </div>
        )}
      </section>

      <section aria-labelledby="log-title">
        <h2 id="log-title" className="text-2xl font-bold">
          Последние открытия
        </h2>
        <p className="mt-1 text-muted">20 последних сканирований всех ваших карточек.</p>
        <div className="mt-4">
          <ScanLog rows={scanRows} showCard />
        </div>
      </section>
    </div>
  );
}
