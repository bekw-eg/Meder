-- Недоставленные уведомления Telegram больше не исчезают молча.
--
-- Раньше задание очереди удалялось по истечении 30 минут, и ни владелец, ни
-- команда не узнавали, что тревога не дошла. Теперь оно переносится в
-- telegram_undelivered с причиной:
--   expired       — Telegram или сеть не ответили за 30 минут (или 5 попыток);
--   blocked       — чат заблокировал бота, удалён или не найден (403 / 400);
--   undecryptable — задание не расшифровалось (сменили ключ шифрования очереди).
--
-- Заблокированный чат сразу отвязывается: иначе экстренный доступ без кода
-- (Break-Glass) продолжал бы открывать медданные, считая, что владельца
-- уведомят, хотя сообщение заведомо не дойдёт. Без чатов hasNotificationChats()
-- возвращает false, и роут /emergency отвечает 403.
--
-- Владелец видит свои записи (без номеров чатов) в кабинете. Записи живут 30 дней.

create table public.telegram_undelivered (
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  card_id uuid references public.cards (id) on delete cascade,
  chat_id bigint not null,
  recipient_label text,
  reason text not null check (reason in ('expired', 'blocked', 'undecryptable')),
  queued_at timestamptz,
  created_at timestamptz not null default now()
);

create index telegram_undelivered_owner_idx on public.telegram_undelivered (owner_id, created_at desc);
create index telegram_undelivered_time_idx on public.telegram_undelivered (created_at);

comment on table public.telegram_undelivered is
  'Уведомления Telegram, которые не удалось доставить. Пишет только сервер; владелец читает свои.';

alter table public.telegram_undelivered enable row level security;
revoke all on public.telegram_undelivered from public, anon, authenticated;
grant select, insert, update, delete on public.telegram_undelivered to service_role;
grant usage, select on sequence public.telegram_undelivered_id_seq to service_role;
-- Номер чата владельцу не нужен: только кому (подпись получателя), почему и когда.
grant select (id, owner_id, card_id, recipient_label, reason, queued_at, created_at)
  on public.telegram_undelivered to authenticated;

create policy "telegram_undelivered: owner reads own"
  on public.telegram_undelivered for select to authenticated
  using (owner_id = (select auth.uid()));

-- Перенос заданий в журнал недоставленных. Подпись получателя берётся до того,
-- как получатель будет удалён.
create function public.move_telegram_jobs_to_undelivered(p_job_ids uuid[], p_reason text)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  moved integer;
begin
  with gone as (
    delete from public.telegram_outbox job
    where job.id = any (p_job_ids)
    returning job.card_id, job.chat_id, job.expires_at
  )
  insert into public.telegram_undelivered (owner_id, card_id, chat_id, recipient_label, reason, queued_at)
  select card.owner_id, gone.card_id, gone.chat_id,
    (select r.label from public.telegram_recipients r
     where r.owner_id = card.owner_id and r.chat_id = gone.chat_id),
    p_reason,
    gone.expires_at - interval '30 minutes'
  from gone
  join public.cards card on card.id = gone.card_id;
  get diagnostics moved = row_count;
  return moved;
end;
$$;

-- Очередь: просроченные задания переносятся, а не удаляются.
create or replace function public.claim_telegram_outbox(p_batch_id uuid default null)
returns setof public.telegram_outbox
language plpgsql
set search_path = ''
as $$
begin
  perform public.move_telegram_jobs_to_undelivered(
    array(select id from public.telegram_outbox where expires_at <= now()),
    'expired'
  );

  if random() < 0.01 then
    delete from public.telegram_undelivered where created_at < now() - interval '30 days';
  end if;

  return query
    with due as (
      select job.id
      from public.telegram_outbox job
      join public.cards card on card.id = job.card_id
      join public.profiles owner on owner.id = card.owner_id
      where (p_batch_id is null or job.batch_id = p_batch_id)
        and job.next_attempt_at <= now()
        and job.expires_at > now()
        and job.attempts < 5
        and card.is_active
        and (job.chat_id = owner.telegram_chat_id or exists (
          select 1 from public.telegram_recipients r
          where r.owner_id = card.owner_id and r.chat_id = job.chat_id
        ))
      order by job.next_attempt_at, job.id
      limit 24
      for update of job skip locked
    )
    update public.telegram_outbox job
    set attempts = job.attempts + 1,
        next_attempt_at = now() + interval '30 seconds' * (job.attempts + 1)
    from due where job.id = due.id
    returning job.*;
end;
$$;

-- Задание, которое нельзя отправить никогда (не расшифровалось).
create function public.fail_telegram_job(p_job_id uuid, p_reason text)
returns void
language sql
set search_path = ''
as $$
  select public.move_telegram_jobs_to_undelivered(array[p_job_id], p_reason);
$$;

-- Telegram ответил, что чат недоступен навсегда: бот заблокирован, чат удалён.
-- Все задания для этого чата переносятся в журнал, чат отвязывается у владельца
-- и у получателей. Возвращает true, если что-то отвязано.
create function public.drop_blocked_telegram_chat(p_chat_id bigint)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  removed_owner boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended('telegram-binding', 0));

  perform public.move_telegram_jobs_to_undelivered(
    array(select id from public.telegram_outbox where chat_id = p_chat_id),
    'blocked'
  );

  update public.profiles set telegram_chat_id = null where telegram_chat_id = p_chat_id;
  removed_owner := found;
  delete from public.telegram_recipients where chat_id = p_chat_id;
  return removed_owner or found;
end;
$$;

-- Состояние очереди для планировщика и мониторинга. Заблокированный чат —
-- решение человека, а не сбой системы, поэтому в счётчик сбоев не входит.
create function public.telegram_outbox_health()
returns table (pending integer, oldest_pending_s integer, failures_last_hour integer)
language sql
stable
set search_path = ''
as $$
  select
    (select count(*)::integer from public.telegram_outbox),
    (select coalesce(extract(epoch from now() - min(expires_at - interval '30 minutes')), 0)::integer
     from public.telegram_outbox),
    (select count(*)::integer from public.telegram_undelivered
     where reason <> 'blocked' and created_at > now() - interval '1 hour');
$$;

revoke execute on function public.move_telegram_jobs_to_undelivered(uuid[], text) from public, anon, authenticated;
revoke execute on function public.claim_telegram_outbox(uuid) from public, anon, authenticated;
revoke execute on function public.fail_telegram_job(uuid, text) from public, anon, authenticated;
revoke execute on function public.drop_blocked_telegram_chat(bigint) from public, anon, authenticated;
revoke execute on function public.telegram_outbox_health() from public, anon, authenticated;
grant execute on function public.move_telegram_jobs_to_undelivered(uuid[], text) to service_role;
grant execute on function public.claim_telegram_outbox(uuid) to service_role;
grant execute on function public.fail_telegram_job(uuid, text) to service_role;
grant execute on function public.drop_blocked_telegram_chat(bigint) to service_role;
grant execute on function public.telegram_outbox_health() to service_role;
