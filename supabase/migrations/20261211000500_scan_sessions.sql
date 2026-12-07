alter table public.scan_log add column scan_session_hash text
  check (scan_session_hash is null or scan_session_hash ~ '^[0-9a-f]{64}$');

create index scan_log_session_idx on public.scan_log
  (card_id, scan_session_hash, access_level, scanned_at desc)
  where scan_session_hash is not null;

create function public.record_card_scan(
  p_card_id uuid,
  p_level public.access_level,
  p_user_agent_short text default null,
  p_via text default null,
  p_session_hash text default null,
  p_rate_key text default null
)
returns table (scan_id uuid, is_new boolean)
language plpgsql
set search_path = ''
as $$
declare
  found_id uuid;
begin
  if p_session_hash is not null and p_level in ('public', 'emergency') then
    perform pg_advisory_xact_lock(hashtextextended(
      'scan-session:' || p_card_id::text || ':' || p_level::text || ':' || p_session_hash, 0
    ));

    select id into found_id
    from public.scan_log
    where card_id = p_card_id and scan_session_hash = p_session_hash
      and access_level = p_level and scanned_at >= now() - interval '30 seconds'
    order by scanned_at desc
    limit 1;

    if found_id is not null then
      return query select found_id, false;
      return;
    end if;
  end if;

  if p_level = 'public' and p_rate_key is not null then
    if public.rate_limit_hit('scan:' || p_card_id::text || ':' || p_rate_key, 12, 600) > 12 then
      return query select null::uuid, false;
      return;
    end if;
  end if;

  insert into public.scan_log (card_id, access_level, user_agent_short, via, scan_session_hash)
  values (p_card_id, p_level, p_user_agent_short, p_via, p_session_hash)
  returning id into found_id;
  return query select found_id, true;
end;
$$;

revoke execute on function public.record_card_scan(uuid, public.access_level, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.record_card_scan(uuid, public.access_level, text, text, text, text)
  to service_role;
