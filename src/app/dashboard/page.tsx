import { Alert, ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { MissingToggle } from "./missing-toggle";
import { ScanLog, type ScanRow } from "./scan-log";

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const { supabase, user } = await requireUser();
  const params = await searchParams;

  const [{ data: cards, error }, { data: scans }, { data: profile }] = await Promise.all([
    supabase
      .from("cards")
      .select("id, person_name, public_code, is_active, pin_hash, medic_access, missing_since, updated_at")
      .order("created_at", { ascending: true }),
    supabase
      .from("scan_log")
      .select("id, scanned_at, access_level, lat, lng, accuracy_m, contact_called_at, emergency_called_at, seizure_started_at, seizure_overdue_at, seizure_duration_s, user_agent_short, cards (person_name)")
      .order("scanned_at", { ascending: false })
      .limit(20),
    supabase.from("profiles").select("telegram_chat_id").eq("id", user.id).maybeSingle(),
  ]);

  if (error) throw new Error("Не удалось загрузить карточки");

  const scanRows: ScanRow[] = (scans ?? []).map(({ cards: card, ...row }) => ({
    ...row,
    cardName: card?.person_name ?? "",
  }));

  const hasCards = Boolean(cards && cards.length > 0);
  const telegramLinked = Boolean(profile?.telegram_chat_id);

  return (
    <div className="space-y-12">
      {params.deleted ? <Alert tone="success">Карточка удалена вместе с журналом.</Alert> : null}
      {params.password === "changed" ? <Alert tone="success">Пароль изменён.</Alert> : null}

      {hasCards && !telegramLinked ? (
        <section
          aria-label="Настройка уведомлений"
          className="flex flex-col gap-3.5 rounded-2xl border-[1.5px] border-accent/35 bg-brand-soft p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="font-display text-base font-bold text-ink sm:text-lg">
              Подключите Telegram перед печатью наклеек
            </p>
            <p className="mt-1 text-sm font-medium text-ink-2">
              Тогда вы сразу узнаете, если карточку открыли, позвонили или запустили таймер приступа, и сможете проверить работу тестовым сообщением.
            </p>
          </div>
          <ButtonLink href="/dashboard/telegram" variant="primary" className="min-h-11 shrink-0 px-4 text-sm">
            Подключить Telegram
          </ButtonLink>
        </section>
      ) : null}

      <section aria-labelledby="cards-title">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 id="cards-title" className="font-display text-2xl text-ink sm:text-3xl">
            Мои карточки
          </h1>
          <ButtonLink href="/dashboard/cards/new">+ Создать карточку</ButtonLink>
        </div>

        {cards && cards.length > 0 ? (
          <ul className="mt-7 grid gap-6 sm:grid-cols-2">
            {cards.map((card) => (
              <li
                key={card.id}
                className="sticker-card flex flex-col justify-between p-5 sm:p-6"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="font-display text-xl text-ink">{card.person_name}</h2>
                    {card.is_active ? (
                      <span className="sticker-badge border-success/35 bg-success-soft text-xs text-ink">QR активен</span>
                    ) : (
                      <span className="sticker-badge border-danger/35 bg-danger-soft text-xs text-danger-strong">QR отключён</span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-muted">
                    {card.medic_access === "break_glass"
                      ? "Экстренный доступ для медика"
                      : card.pin_hash
                        ? "Доступ медика по ПИН-коду"
                        : "ПИН для медика не задан"}
                  </p>
                  {card.missing_since ? (
                    <div className="mt-4">
                      <MissingToggle cardId={card.id} missingSince={card.missing_since} isActive={card.is_active} />
                    </div>
                  ) : null}
                </div>

                <div className="mt-5 flex flex-wrap gap-2.5">
                  <ButtonLink href={`/dashboard/cards/${card.id}/edit`} variant="secondary" className="min-h-11 px-4 text-sm">
                    Изменить и журнал
                  </ButtonLink>
                  <ButtonLink href={`/dashboard/cards/${card.id}/qr`} variant="secondary" className="min-h-11 px-4 text-sm">
                    QR и печать
                  </ButtonLink>
                  {card.is_active ? (
                    <ButtonLink
                      href={`/c/${card.public_code}`}
                      variant="ghost"
                      className="min-h-11 px-4 text-sm"
                      target="_blank"
                    >
                      Как видят по QR ↗
                    </ButtonLink>
                  ) : null}
                  {!card.missing_since ? (
                    <MissingToggle cardId={card.id} missingSince={null} isActive={card.is_active} />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="sticker-card mt-7 p-6">
            <p className="text-lg font-semibold text-ink">
              Карточек пока нет. Создайте первую — это займёт около 5 минут.
            </p>
            <div className="mt-4">
              <ButtonLink href="/dashboard/cards/new">Создать карточку</ButtonLink>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="log-title" className="sticker-rule pt-8">
        <h2 id="log-title" className="font-display text-2xl text-ink">
          Последние открытия
        </h2>
        <p className="mt-1.5 text-sm font-medium text-muted">20 последних сканирований всех ваших карточек.</p>
        <div className="mt-5">
          <ScanLog rows={scanRows} showCard />
        </div>
      </section>
    </div>
  );
}
