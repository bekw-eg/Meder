create table public.telegram_outbox (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  card_id uuid not null references public.cards (id) on delete cascade,
  chat_id bigint not null,
  envelope text not null,
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '15 minutes',
  unique (batch_id, chat_id)
);

create index telegram_outbox_due on public.telegram_outbox (next_attempt_at);
create index telegram_outbox_expires on public.telegram_outbox (expires_at);
create index telegram_outbox_card on public.telegram_outbox (card_id);

alter table public.telegram_outbox enable row level security;
revoke all on public.telegram_outbox from public, anon, authenticated;
grant select, insert, update, delete on public.telegram_outbox to service_role;

create function public.claim_telegram_outbox(p_batch_id uuid default null)
returns setof public.telegram_outbox
language plpgsql
set search_path = ''
as $$
begin
  delete from public.telegram_outbox where expires_at <= now();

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

revoke execute on function public.claim_telegram_outbox(uuid) from public, anon, authenticated;
grant execute on function public.claim_telegram_outbox(uuid) to service_role;
