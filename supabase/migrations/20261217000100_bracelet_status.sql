-- Meder: статус NFC-браслета.
--
-- У браслета свой код, отдельный от кода QR-наклейки: /c/<bracelet_code>.
-- Пока bracelet_lost_since не null, по коду браслета открывается заглушка
-- без данных, а наклейка с QR продолжает работать. «Нашёлся» —
-- bracelet_lost_since = null. Пропал насовсем — владелец выпускает новый код
-- браслета и записывает его на новую метку.
--
-- bracelet_notify_team: при потере владелец разрешил сообщить команде Meder
-- в Telegram (TELEGRAM_ALERT_CHAT_ID), чтобы команда связалась с ним.

-- Существующим карточкам код выдаётся сразу: volatile-значение по умолчанию
-- вычисляется для каждой строки. 32 hex-символа = 122 случайных бита.
alter table public.cards
  add column bracelet_code text not null unique
    default replace(gen_random_uuid()::text, '-', '')
    check (bracelet_code ~ '^[A-Za-z0-9_-]{12,64}$'),
  add column bracelet_lost_since timestamptz,
  add column bracelet_notify_team boolean not null default false;

-- Один и тот же код у QR и браслета сделал бы заглушку бессмысленной.
alter table public.cards
  add constraint cards_bracelet_code_differs check (bracelet_code <> public_code);

comment on column public.cards.bracelet_code is
  'Код NFC-браслета для ссылки /c/<code>; отдельный от public_code (QR).';
comment on column public.cards.bracelet_lost_since is
  'Когда владелец отметил браслет потерянным; null — браслет при владельце.';
comment on column public.cards.bracelet_notify_team is
  'Владелец разрешил сообщать команде Meder о потере браслета и его открытиях.';

-- Служебные поля: не трогают updated_at (триггер перечисляет колонки явно).
grant update (bracelet_code, bracelet_lost_since, bracelet_notify_team) on public.cards to authenticated;

-- Коды QR и браслетов не пересекаются между карточками. Уникальность каждой
-- колонки этого не гарантирует, а владелец может сам задать public_code.
-- Без проверки тот, кто знает чужой код браслета (его видит каждый, кто
-- коснулся метки), записал бы его как QR своей карточки и перехватил браслет.
-- security definer: проверка должна видеть чужие строки сквозь RLS.
-- Блокировка сериализует редкие смены кодов, чтобы проверка не пропустила гонку.
create function public.cards_codes_disjoint()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('meder:card-codes'));
  if exists (
    select 1 from public.cards as other
    where other.id <> new.id
      and (other.public_code = new.bracelet_code or other.bracelet_code = new.public_code)
  ) then
    raise exception 'card code already in use' using errcode = '23505';
  end if;
  return new;
end;
$$;

revoke execute on function public.cards_codes_disjoint() from public, anon, authenticated;

create trigger cards_codes_disjoint
  before insert or update of public_code, bracelet_code
  on public.cards
  for each row execute function public.cards_codes_disjoint();

-- ---------------------------------------------------------------------------
-- Очередь сообщений команде Meder о браслетах.
--
-- Общая очередь telegram_outbox доставляет только в чаты владельца и его
-- получателей, поэтому у сообщений команде своя таблица. Порядок тот же:
-- задание сохраняется до отправки, первая попытка — сразу после ответа,
-- повторы — планировщик раз в 5 минут (/api/internal/telegram-outbox).
-- Команде некуда спешить так, как родителю, поэтому задание живёт сутки.
-- Текст (имя человека, почта владельца) хранится зашифрованным, как в
-- telegram_outbox. Удаление карточки удаляет и её неотправленные сообщения.
--
-- Сбои не удаляются молча: задание с failed_at (бот удалён из чата команды,
-- не расшифровать, сутки без доставки) хранится ещё сутки, и
-- team_outbox_health() считает его — планировщик краснеет и предупреждает.
-- ---------------------------------------------------------------------------
create table public.team_outbox (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  chat_id bigint not null,
  envelope text not null,
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now(),
  failed_at timestamptz,
  failure text check (failure in ('blocked', 'undecryptable', 'expired')),
  check ((failed_at is null) = (failure is null))
);

create index team_outbox_due on public.team_outbox (next_attempt_at);
create index team_outbox_card on public.team_outbox (card_id);

alter table public.team_outbox enable row level security;
revoke all on public.team_outbox from public, anon, authenticated;
grant select, insert, update, delete on public.team_outbox to service_role;

-- Ожидание растёт (30 с × попытка), но не больше 4 минут — меньше интервала
-- планировщика, поэтому каждый его запуск застаёт задание готовым.
create function public.claim_team_outbox(p_id uuid default null)
returns setof public.team_outbox
language plpgsql
set search_path = ''
as $$
begin
  -- Сутки без доставки — сбой, а не тихое удаление.
  update public.team_outbox set failed_at = now(), failure = 'expired'
  where failed_at is null and expires_at <= now();
  delete from public.team_outbox where failed_at <= now() - interval '1 day';

  return query
    with due as (
      select job.id
      from public.team_outbox job
      where (p_id is null or job.id = p_id)
        and job.failed_at is null
        and job.next_attempt_at <= now()
        and job.expires_at > now()
      order by job.next_attempt_at, job.id
      limit 24
      for update of job skip locked
    )
    update public.team_outbox job
    set attempts = job.attempts + 1,
        next_attempt_at = now() + least(interval '30 seconds' * (job.attempts + 1), interval '4 minutes')
    from due where job.id = due.id
    returning job.*;
end;
$$;

revoke execute on function public.claim_team_outbox(uuid) from public, anon, authenticated;
grant execute on function public.claim_team_outbox(uuid) to service_role;

-- Состояние очереди команды для планировщика: те же поля, что у
-- telegram_outbox_health(), и тот же порог (src/lib/telegram/outbox.ts).
create function public.team_outbox_health()
returns table (pending integer, oldest_pending_s integer, failures_last_hour integer)
language sql
stable
set search_path = ''
as $$
  select
    (select count(*)::integer from public.team_outbox where failed_at is null),
    (select coalesce(extract(epoch from now() - min(created_at)), 0)::integer
     from public.team_outbox where failed_at is null),
    (select count(*)::integer from public.team_outbox where failed_at > now() - interval '1 hour');
$$;

revoke execute on function public.team_outbox_health() from public, anon, authenticated;
grant execute on function public.team_outbox_health() to service_role;
