-- При ошибке постановки в очередь координаты не считаются принятыми:
-- посетитель может повторить отправку для того же открытия.
create function public.save_scan_location(
  p_scan_id uuid, p_card_id uuid, p_session_hash text,
  p_lat double precision, p_lng double precision, p_jobs jsonb,
  p_accuracy_m real default null
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.scan_log as scan
  set lat = p_lat, lng = p_lng, accuracy_m = p_accuracy_m
  where scan.id = p_scan_id and scan.card_id = p_card_id
    and scan.scan_session_hash = p_session_hash
    and scan.scanned_at >= now() - interval '1 hour'
    and scan.lat is null
    and exists (select 1 from public.cards where id = p_card_id and is_active);

  if found then
    insert into public.telegram_outbox (id, batch_id, card_id, chat_id, envelope)
    select job.id, job.batch_id, p_card_id, job.chat_id, job.envelope
    from jsonb_to_recordset(p_jobs) as job(id uuid, batch_id uuid, chat_id bigint, envelope text);
    return 'saved';
  end if;

  if exists (
    select 1 from public.scan_log as scan
    where scan.id = p_scan_id and scan.card_id = p_card_id
      and scan.scan_session_hash = p_session_hash
      and scan.scanned_at >= now() - interval '1 hour'
      and scan.lat is not null
  ) then
    return 'already_sent';
  end if;
  return 'scan_required';
end;
$$;

revoke execute on function public.save_scan_location(uuid, uuid, text, double precision, double precision, jsonb, real)
  from public, anon, authenticated;
grant execute on function public.save_scan_location(uuid, uuid, text, double precision, double precision, jsonb, real)
  to service_role;
