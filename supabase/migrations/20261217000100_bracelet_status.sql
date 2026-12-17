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
