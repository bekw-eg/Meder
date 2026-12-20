-- No automatic network traffic in local, CI or restored databases.
-- Schedule separately with supabase/ops/enable-telegram.sql on the live database.
create extension if not exists pg_net with schema extensions;
create schema if not exists meder_ops;
revoke all on schema meder_ops from public, anon, authenticated, service_role;

create table meder_ops.telegram_ticks (
  request_id bigint primary key,
  sent_at timestamptz not null default clock_timestamp(),
  token_hash bytea unique,
  claimed_at timestamptz,
  http_status integer,
  healthy boolean
);
create index telegram_ticks_time on meder_ops.telegram_ticks(sent_at desc);
revoke all on meder_ops.telegram_ticks from public, anon, authenticated, service_role;

-- Only the server may redeem one of the high-entropy, single-use tickets.
-- No long-lived bearer secret in cron.job, migrations or HTTP history.
create function public.claim_telegram_tick(p_ticket text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_ticket is null or p_ticket !~ '^[0-9a-f]{64}$' then return false; end if;
  update meder_ops.telegram_ticks
    set token_hash=null, claimed_at=clock_timestamp()
    where token_hash=sha256(convert_to(p_ticket,'UTF8'))
      and sent_at > clock_timestamp() - interval '50 seconds';
  return found;
end;
$$;
revoke all on function public.claim_telegram_tick(text) from public, anon, authenticated;
grant execute on function public.claim_telegram_tick(text) to service_role;

create function meder_ops.telegram_tick() returns void
language plpgsql security invoker set search_path = '' as $$
declare
  ticket text;
  request bigint;
  last_tick meder_ops.telegram_ticks;
begin
  if not pg_try_advisory_xact_lock(hashtext('meder:telegram:tick')) then return; end if;
  delete from meder_ops.telegram_ticks where sent_at < now() - interval '7 days';
  -- Capture only the outcome, never the response body or notification details.
  update meder_ops.telegram_ticks t set http_status=r.status_code, token_hash=null,
    healthy=case when r.status_code=200 and t.claimed_at is not null
      and pg_input_is_valid(r.content,'jsonb') then coalesce(r.content::jsonb->'healthy'='true'::jsonb,false)
      else false end
    from net._http_response r where t.request_id=r.id and t.healthy is null and r.created >= t.sent_at - interval '2 seconds';
  update meder_ops.telegram_ticks set healthy=false, token_hash=null
    where healthy is null and sent_at < now() - interval '55 seconds';

  select * into last_tick from meder_ops.telegram_ticks order by sent_at desc limit 1;
  if last_tick.sent_at > now() - interval '50 seconds' then return; end if;
  -- Idle: one health probe every five minutes. Due work or failure: next minute.
  if last_tick.healthy and last_tick.sent_at > now() - interval '4 minutes 50 seconds'
    and not exists (select from public.telegram_outbox where next_attempt_at<=now() or expires_at<=now())
    and not exists (select from public.team_outbox where failed_at is null and (next_attempt_at<=now() or expires_at<=now()))
    and not exists (select from public.due_family_reviews()) then return;
  end if;
  ticket := replace(gen_random_uuid()::text || gen_random_uuid()::text,'-','');
  request := net.http_get(
    url:='https://meder.kz/api/internal/telegram-outbox',
    headers:=jsonb_build_object('X-Meder-Tick',ticket),
    timeout_milliseconds:=40000);
  insert into meder_ops.telegram_ticks(request_id,token_hash)
    values(request,sha256(convert_to(ticket,'UTF8')));
end;
$$;
revoke all on function meder_ops.telegram_tick() from public, anon, authenticated, service_role;

create function public.telegram_tick_healthy() returns boolean
language sql security definer set search_path = '' as $$
  select exists (select from meder_ops.telegram_ticks
    where healthy and sent_at >= now() - interval '12 minutes');
$$;
revoke all on function public.telegram_tick_healthy() from public, anon, authenticated;
grant execute on function public.telegram_tick_healthy() to service_role;
