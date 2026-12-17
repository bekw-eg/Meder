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
