import { Grid, PageHeader, Stack } from "@/components/layout";
import { mainActive } from "@/lib/carriers";
import { Badge, Card, EmptyState } from "@/components/ui/surfaces";
import { Illustration } from "@/components/ui/illustrations";
import { Icon } from "@/components/ui/icon";
import { RescueInbox } from "@/components/rescue/inbox";
import { getOwnerTranslator } from "@/lib/i18n/server";
import { Alert, ButtonLink } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { MissingToggle } from "./missing-toggle";
import { ScanLog, type ScanRow } from "./scan-log";
import { UndeliveredNotice } from "./undelivered-notice";
import { CardReadiness } from "./card-readiness";
import { checkFields, checkRecipients, reviewCard } from "@/lib/meder-check";
import { braceletRemainingMs, braceletState } from "@/lib/bracelet";
import { BraceletCountdown } from "./bracelet-countdown";
import Link from "next/link";
import { FamilyInbox } from "./family/inbox";
import { CardRow } from "./card-row";
import { FirstSteps } from "./first-steps";
import { LoadError } from "./load-error";

export const dynamic = "force-dynamic";

/** Сколько кодов сейчас открывают карточку. */
function workingCarriers(card: {
  is_active: boolean; bracelet_lost_since: string | null; card_carriers: { kind: string; enabled: boolean }[];
}) {
  if (!card.is_active) return 0;
  const blocked = braceletState(card.bracelet_lost_since) === "blocked";
  return card.card_carriers.filter(c => c.enabled && !(c.kind === "bracelet" && blocked)).length;
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const t = await getOwnerTranslator();
  const { supabase, user } = await requireUser();
  const params = await searchParams;

  const [{ data: cards, error }, { data: scans, error: logError }, chats, { data: reviews }, { data: family }] = await Promise.all([
    supabase
      .from("cards")
      .select(checkFields)
      .order("created_at", { ascending: true }),
    supabase
      .from("scan_log")
      .select("id, scanned_at, access_level, lat, lng, accuracy_m, contact_called_at, emergency_called_at, seizure_started_at, seizure_overdue_at, seizure_duration_s, via, carrier_kind, carrier_label, user_agent_short, cards (person_name)")
      .order("scanned_at", { ascending: false })
      .limit(20),
    // null — сбой: это не то же самое, что «Telegram не подключён».
    checkRecipients(user.id).catch(() => null),
    supabase.from("family_reviews").select("card_id").lte("due_at", "now"),
    supabase.from("family_members").select("card_id,accepted_at").or("deadline.is.null,deadline.gt.now"),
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
      {hasCards && <RescueInbox target={typeof params.rescue === "string" ? params.rescue : undefined} />}
      <FamilyInbox />

      <section aria-labelledby="cards-title">
        <Stack>
          <PageHeader id="cards-title" title={t("Мои карточки")} actions={hasCards && (
            <ButtonLink href="/dashboard/cards/new" variant="secondary">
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
                        <Badge className="mt-2" tone={mainActive(card) ? "success" : "warning"}>
                          <Icon name="qr" className="size-4" />
                          {!card.is_active ? t("Карточка отключена") : mainActive(card) ? t("QR активен") : t("Основной QR отключён")}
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
                    <CardReadiness id={card.id} view={chats && reviewCard(card, chats).view} t={t} />
                    {reviews?.some(r => r.card_id === card.id) && (
                      <Link href={`/dashboard/cards/${card.id}/check`} className="flex items-center gap-2 rounded-control bg-peach p-3 text-sm font-bold">
                        <Icon name="clock" />{t("Пора повторить проверку")}<Icon name="right" className="ml-auto size-4" />
                      </Link>
                    )}
                    <CardRow href={`/dashboard/cards/${card.id}/ids`} icon="tag" title={t("Наклейки и браслет")} module="Meder ID">
                      {t("Работают: {0} из {1}", workingCarriers(card), card.card_carriers.length)}
                    </CardRow>
                    <CardRow href={`/dashboard/cards/${card.id}/family`} icon="heart" title={t("Доступ близких")} module="Meder Family"
                      tone="bg-lilac">
                      {!family ? t("Не удалось загрузить") : family.some(m => m.card_id === card.id)
                        ? t("С доступом · {0}", family.filter(m => m.card_id === card.id && m.accepted_at).length)
                        : t("Пригласить близких")}
                    </CardRow>
                    <div className="card-links">
                      <ButtonLink href={`/dashboard/cards/${card.id}/edit`} variant="secondary">
                        <Icon name="pencil" />{t("Изменить")}
                      </ButtonLink>
                      <ButtonLink href={`/dashboard/cards/${card.id}/qr`} variant="secondary">
                        <Icon name="qr" />{t("QR и печать")}
                      </ButtonLink>
                      {mainActive(card) && (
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
              <FirstSteps t={t} />
            )}
            {!chats && <LoadError>{t("Не удалось проверить подключение Telegram.")}</LoadError>}
            {hasCards && chats?.length === 0 && (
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
            {logError ? <LoadError>{t("Не удалось загрузить журнал открытий.")}</LoadError>
              : <ScanLog rows={scanRows} showCard qrHref={firstQr} />}
          </Stack>
        </section>
      )}
    </Stack>
  );
}
