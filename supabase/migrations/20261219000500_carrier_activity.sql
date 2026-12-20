-- Fetch latest openings for the owner's items with one request. Keep the
-- activity of a disabled item visible, but flag events from an earlier revision.
create function public.carrier_activity(p_card uuid)
returns table(carrier_id uuid, scanned_at timestamptz, via text, earlier boolean)
language sql stable security invoker set search_path = '' as $$
  select k.id, s.scanned_at, s.via, s.carrier_revision is distinct from k.revision
  from public.card_carriers k
  cross join lateral (
    select l.scanned_at, l.via, l.carrier_revision
    from public.scan_log l
    where l.card_id=k.card_id and l.carrier_id=k.id and l.access_level='public'
    order by l.scanned_at desc limit 1
  ) s
  where k.card_id=p_card
$$;
revoke all on function public.carrier_activity(uuid) from public, anon;
grant execute on function public.carrier_activity(uuid) to authenticated;
