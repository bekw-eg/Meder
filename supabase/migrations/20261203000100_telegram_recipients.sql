-- Meder: несколько получателей уведомлений.
--
-- Владелец (profiles.telegram_chat_id) приглашает других взрослых — второго
-- родителя, бабушку, учителя — одноразовой ссылкой на бота. Код приглашения —
-- та же telegram_link_codes, но с recipient_label: по /start такой код
-- добавляет чат в telegram_recipients, а не привязывает кабинет.
-- Все уведомления уходят владельцу и всем получателям.
-- Пишет только сервер; владелец видит список и может удалить получателя.

alter table public.telegram_link_codes
  add column recipient_label text
    check (recipient_label is null or char_length(btrim(recipient_label)) between 1 and 40);

comment on column public.telegram_link_codes.recipient_label is
  'null — код привязки кабинета владельца; иначе — приглашение получателя с этим именем.';

create table public.telegram_recipients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  chat_id bigint not null,
  label text not null check (char_length(btrim(label)) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (owner_id, chat_id)
);

create index telegram_recipients_chat_idx on public.telegram_recipients (chat_id);

comment on table public.telegram_recipients is
  'Дополнительные чаты для уведомлений владельца. Добавляет только сервер по коду приглашения.';

alter table public.telegram_recipients enable row level security;

revoke all on public.telegram_recipients from anon, authenticated;
grant select, insert, update, delete on public.telegram_recipients to service_role;
-- chat_id владельцу не нужен: только имя и дата.
grant select (id, owner_id, label, created_at) on public.telegram_recipients to authenticated;
grant delete on public.telegram_recipients to authenticated;

create policy "telegram_recipients: owner reads own"
  on public.telegram_recipients for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "telegram_recipients: owner removes own"
  on public.telegram_recipients for delete to authenticated
  using (owner_id = (select auth.uid()));
