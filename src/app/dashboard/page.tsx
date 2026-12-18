import { Grid, PageHeader, Stack } from "@/components/layout";
import { Badge, Card, EmptyState } from "@/components/ui/surfaces";
import { Illustration } from "@/components/ui/illustrations";
import { Icon } from "@/components/ui/icon";
import { getOwnerTranslator } from "@/lib/i18n/server";
import { Alert, ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { MissingToggle } from "./missing-toggle";
import { ScanLog, type ScanRow } from "./scan-log";
import { UndeliveredNotice } from "./undelivered-notice";
import { CardReadiness } from "./card-readiness";
import { hasNotificationChats } from "@/lib/notify";
import { braceletRemainingMs, braceletState } from "@/lib/bracelet";
import { BraceletCountdown } from "./bracelet-countdown";

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const t = await getOwnerTranslator();
  const { supabase, user } = await requireUser();
  const params = await searchParams;

  const [{ data: cards, error }, { data: scans }, telegramLinked] = await Promise.all([
    supabase
      .from("cards")
      .select("id, person_name, public_code, is_active, bracelet_lost_since, pin_hash, medic_access, missing_since, updated_at, summary, contacts(phone), scan_log(id)")
      .or("via.eq.qr,via.is.null", { referencedTable: "scan_log" })
      .limit(1, { referencedTable: "scan_log" })
      .order("created_at", { ascending: true }),
    supabase
      .from("scan_log")
      .select("id, scanned_at, access_level, lat, lng, accuracy_m, contact_called_at, emergency_called_at, seizure_started_at, seizure_overdue_at, seizure_duration_s, via, user_agent_short, cards (person_name)")
      .order("scanned_at", { ascending: false })
      .limit(20),
    hasNotificationChats(user.id).catch(() => false),
  ]);

  if (error) throw new Error(t("Не удалось загрузить карточки"));

  const scanRows: ScanRow[] = (scans ?? []).map(({ cards: card, ...row }) => ({
    ...row,
    cardName: card?.person_name ?? "",
  }));

  const hasCards = Boolean(cards && cards.length > 0);

  const firstQr = cards?.[0] && `/dashboard/cards/${cards[0].id}/qr`;
  return (
    <Stack gap="lg">
      {params.deleted ? <Alert tone="success">{t("Карточка удалена вместе с журналом.")}</Alert> : null}
      {params.password === "changed" ? <Alert tone="success">{t("Пароль изменён.")}</Alert> : null}

      <UndeliveredNotice supabase={supabase} />

      <section aria-labelledby="cards-title">
        <Stack>
          <PageHeader id="cards-title" title={t("Мои карточки")} actions={hasCards && (
            <ButtonLink href="/dashboard/cards/new" className="dashboard-create">
              <Icon name="plus" />{t("Создать карточку")}
            </ButtonLink>
          )} />
          <div className="owner-overview">
            {cards && cards.length > 0 ? (
              <Grid as="ul" columns={3} className="owner-cards">
                {cards.map((card) => (
                  <Card as="li" key={card.id} variant="interactive" className="owner-card">
                    <div className="flex items-center gap-3">
                      <span aria-hidden className="identity-initial font-display">{Array.from(card.person_name)[0]}</span>
                      <div>
                        <h2 className="font-display text-xl">{card.person_name}</h2>
                        <Badge className="mt-2" tone={card.is_active ? "success" : "warning"}>
                          <Icon name="qr" className="size-4" />
                          {card.is_active ? t("QR активен") : t("QR отключён")}
                        </Badge>
                        {card.bracelet_lost_since ? (
                          <Badge className="mt-2 ml-2" tone="warning">
                            {t("Браслет потерян")}
                            {braceletState(card.bracelet_lost_since) === "pending" ? (
                              <> · <BraceletCountdown compact remainingMs={braceletRemainingMs(card.bracelet_lost_since)} /></>
                            ) : null}
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <p className="text-sm text-muted">{card.medic_access === "break_glass"
                      ? t("Экстренный доступ для медика")
                      : card.pin_hash ? t("Доступ медика по ПИН-коду") : t("ПИН для медика не задан")}</p>
                    <CardReadiness card={card} telegramLinked={telegramLinked} t={t} />
                    <div className="card-links">
                      <ButtonLink href={`/dashboard/cards/${card.id}/edit`} variant="secondary">
                        <Icon name="pencil" />{t("Изменить")}
                      </ButtonLink>
                      <ButtonLink href={`/dashboard/cards/${card.id}/qr`} variant="secondary">
                        <Icon name="qr" />{t("QR и печать")}
                      </ButtonLink>
                      {card.is_active && (
                        <ButtonLink href={`/c/${card.public_code}`} target="_blank" variant="ghost">
                          <Icon name="eye" />{t("Как видят по QR")}
                        </ButtonLink>
                      )}
                    </div>
                    <MissingToggle cardId={card.id} missingSince={card.missing_since} isActive={card.is_active} />
                  </Card>
                ))}
              </Grid>
            ) : (
              <EmptyState illustration={<Illustration kind="card" />} title={t("Карточек пока нет.")}
                action={<ButtonLink href="/dashboard/cards/new">{t("Создать первую карточку")}</ButtonLink>} />
            )}
            {hasCards && !telegramLinked && (
              <EmptyState title={t("Подключите уведомления в Telegram")} illustration={<Illustration kind="send" />}
                action={<ButtonLink href="/dashboard/telegram" variant="secondary">{t("Подключить Telegram")}</ButtonLink>}>
                {t("Чтобы сразу узнавать об открытиях, звонках и геопозиции.")}
              </EmptyState>
            )}
          </div>
        </Stack>
      </section>

      {hasCards && (
        <section aria-labelledby="log-title">
          <Stack>
            <h2 id="log-title" className="font-display text-2xl">{t("Последние открытия")}</h2>
            <ScanLog rows={scanRows} showCard qrHref={firstQr} />
          </Stack>
        </section>
      )}
    </Stack>
  );
}
