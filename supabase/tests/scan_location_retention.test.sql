begin;
select plan(6);

select ok(has_column_privilege('authenticated', 'public.profiles', 'public_scan_sound', 'UPDATE'),
  'owner can change sound settings');
select ok(has_column_privilege('authenticated', 'public.profiles', 'notification_locale', 'UPDATE'),
  'owner can change the notification language');
select ok(not has_column_privilege('anon', 'public.profiles', 'public_scan_sound', 'UPDATE'),
  'anon cannot change notification settings');

select is(
  (select active from cron.job where jobname = 'meder-clear-expired-scan-locations'),
  true,
  'location cleanup is active'
);

insert into public.scan_log (id, card_id, access_level, scanned_at, lat, lng, accuracy_m)
values
  ('c0000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222',
    'public', now() - interval '31 days', 43.2, 76.9, 15),
  ('c0000000-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222',
    'public', now() - interval '29 days', 43.2, 76.9, 15);

do $$
begin
  execute (select command from cron.job where jobname = 'meder-clear-expired-scan-locations');
end;
$$;

select is(
  (select lat is null and lng is null and accuracy_m is null from public.scan_log
    where id = 'c0000000-0000-4000-8000-000000000001'),
  true,
  'an old visit remains without coordinates or accuracy'
);
select is(
  (select lat from public.scan_log where id = 'c0000000-0000-4000-8000-000000000002'),
  43.2::double precision,
  'a recent visit retains its coordinates'
);

select * from finish();
rollback;
