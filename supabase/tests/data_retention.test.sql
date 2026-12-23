-- Удаление и сроки хранения: миграция 20261224000100_data_retention.sql.
begin;
select plan(17);

select is(
  (select array_agg(jobname order by jobname) from cron.job
    where active and jobname in ('meder-purge-expired', 'meder-forget-deleted-accounts')),
  array['meder-forget-deleted-accounts', 'meder-purge-expired']::text[], 'cleanup jobs are active');
select ok(not has_function_privilege('authenticated', 'public.orphaned_card_photos()', 'execute'),
  'users cannot list files');
select ok(has_function_privilege('service_role', 'public.orphaned_card_photos()', 'execute'),
  'server can list forgotten files');

-- Синтетический владелец с карточкой и данными во всех таблицах.
insert into auth.users (id, email) values ('eeeeeeee-0000-4000-8000-000000000001', 'erase@meder.test');
insert into public.profiles (id) values ('eeeeeeee-0000-4000-8000-000000000001') on conflict do nothing;
insert into storage.objects (bucket_id, name, created_at) values
  ('card-photos', 'eeeeeeee-0000-4000-8000-000000000001/44444444-4444-4444-8444-444444444441.jpg', now() - interval '3 days'),
  ('card-photos', 'eeeeeeee-0000-4000-8000-000000000001/44444444-4444-4444-8444-444444444442.jpg', now() - interval '25 hours'),
  ('card-photos', 'eeeeeeee-0000-4000-8000-000000000001/44444444-4444-4444-8444-444444444443.jpg', now() - interval '23 hours');
insert into public.cards (id, owner_id, public_code, person_name, photo_path) values
  ('eeeeeeee-0000-4000-8000-000000000002', 'eeeeeeee-0000-4000-8000-000000000001', 'test-erase-card-1', 'Erase',
   'eeeeeeee-0000-4000-8000-000000000001/44444444-4444-4444-8444-444444444441.jpg');
create function pg_temp.mine() returns setof text language sql as
  $$select right(f, 5) from public.orphaned_card_photos() f where f like 'eeeeeeee-0000-4000-8000-000000000001/%' order by 1$$;
select results_eq('select * from pg_temp.mine()', array['2.jpg'],
  'linked and fresh files stay, a file unlinked for a day is listed');

-- Сроки без участия обработчика Telegram.
insert into public.telegram_outbox (id, batch_id, card_id, chat_id, envelope, expires_at) values
  ('eeeeeeee-0000-4000-8000-00000000000a', gen_random_uuid(), 'eeeeeeee-0000-4000-8000-000000000002', 1, 'x', now() - interval '1 minute'),
  ('eeeeeeee-0000-4000-8000-00000000000b', gen_random_uuid(), 'eeeeeeee-0000-4000-8000-000000000002', 1, 'x', now() + interval '1 minute');
insert into public.team_outbox (card_id, chat_id, envelope, expires_at) values
  ('eeeeeeee-0000-4000-8000-000000000002', 1, 'x', now() - interval '1 minute');
insert into public.team_outbox (card_id, chat_id, envelope, failed_at, failure) values
  ('eeeeeeee-0000-4000-8000-000000000002', 2, 'x', now() - interval '25 hours', 'expired');
insert into public.telegram_undelivered (owner_id, chat_id, reason, created_at) values
  ('eeeeeeee-0000-4000-8000-000000000001', 3, 'expired', now() - interval '31 days'),
  ('eeeeeeee-0000-4000-8000-000000000001', 4, 'expired', now() - interval '29 days');
insert into public.rate_limit_hits (key, hit_at) values
  ('erase-old', now() - interval '25 hours'), ('erase-new', now() - interval '23 hours');
insert into public.pin_attempts (card_id, attempted_at) values
  ('eeeeeeee-0000-4000-8000-000000000002', now() - interval '25 hours'),
  ('eeeeeeee-0000-4000-8000-000000000002', now() - interval '23 hours');
insert into public.telegram_link_codes (code, owner_id, expires_at) values
  (repeat('e', 32), 'eeeeeeee-0000-4000-8000-000000000001', now() - interval '25 hours');

-- Журнал входов: действующий аккаунт, удалённый и запись о самом удалении.
insert into auth.audit_log_entries (id, payload, created_at) values
  ('eeeeeeee-0000-4000-8000-0000000000a1', '{"action":"login","actor_id":"eeeeeeee-0000-4000-8000-000000000001","actor_username":"erase@meder.test","traits":{"provider":"email"}}', now()),
  ('eeeeeeee-0000-4000-8000-0000000000a2', '{"action":"login","actor_id":"eeeeeeee-0000-4000-8000-0000000000ff","actor_username":"gone@meder.test","traits":{"provider":"email"}}', now()),
  ('eeeeeeee-0000-4000-8000-0000000000a3', '{"action":"user_deleted","actor_id":"00000000-0000-0000-0000-000000000000","actor_username":"service_role","traits":{"user_email":"gone@meder.test","user_id":"eeeeeeee-0000-4000-8000-0000000000ff"}}', now()),
  ('eeeeeeee-0000-4000-8000-0000000000a4', '{"action":"other","actor_id":"00000000-0000-0000-0000-000000000000","actor_username":"service_role"}', now());

create function pg_temp.run_job(name text) returns void language plpgsql as
  $$begin execute (select command from cron.job where jobname = name); end$$;
do $$begin perform pg_temp.run_job('meder-purge-expired'); perform pg_temp.run_job('meder-forget-deleted-accounts'); end$$;

select results_eq($$select id from public.telegram_outbox where card_id='eeeeeeee-0000-4000-8000-000000000002'$$,
  array['eeeeeeee-0000-4000-8000-00000000000b'::uuid], 'expired alert leaves the queue, a pending one stays');
select results_eq($$select chat_id from public.telegram_undelivered where owner_id='eeeeeeee-0000-4000-8000-000000000001' order by 1$$,
  array[1, 4]::bigint[], 'expired alert becomes a delivery failure, records older than 30 days go');
select results_eq($$select chat_id from public.team_outbox where card_id='eeeeeeee-0000-4000-8000-000000000002' and failure='expired'$$,
  array[1]::bigint[], 'team message is marked as failed, a day later it is gone');
select results_eq($$select key from public.rate_limit_hits where key like 'erase-%'$$, array['erase-new'], 'counters live for a day');
select is((select count(*)::int from public.pin_attempts where card_id='eeeeeeee-0000-4000-8000-000000000002'), 1, 'PIN attempts live for a day');
select is_empty($$select 1 from public.telegram_link_codes where code=repeat('e', 32)$$, 'expired link codes are removed');
select results_eq($$select right(id::text, 2) from auth.audit_log_entries where id::text like 'eeeeeeee-%' order by 1$$,
  array['a1', 'a4'], 'sign-in log forgets deleted accounts only');

-- Удаление аккаунта: ни почты, ни id, ни карточки нигде не остаётся.
delete from auth.users where id = 'eeeeeeee-0000-4000-8000-000000000001';
do $$begin perform pg_temp.run_job('meder-forget-deleted-accounts'); end$$;
create function pg_temp.traces(needle text) returns setof text language plpgsql as $$
declare t record; n int;
begin
  for t in select s.nspname, c.relname from pg_class c join pg_namespace s on s.oid=c.relnamespace
    where c.relkind='r' and s.nspname in ('public','auth','meder_ops') loop
    execute format('select count(*) from %I.%I r where r::text like %L', t.nspname, t.relname, '%'||needle||'%') into n;
    if n > 0 then return next t.nspname || '.' || t.relname; end if;
  end loop;
end$$;
select is_empty($$select pg_temp.traces('erase@meder.test')$$, 'no email left after account deletion');
select is_empty($$select pg_temp.traces('eeeeeeee-0000-4000-8000-000000000001')$$, 'no account id left');
select is_empty($$select pg_temp.traces('eeeeeeee-0000-4000-8000-000000000002')$$, 'no card id left');
select results_eq('select * from pg_temp.mine()', array['1.jpg', '2.jpg'], 'files of a deleted account are found');

-- Прямая запись в хранилище закрыта.
select is_empty($$select policyname from pg_policies where schemaname='storage' and tablename='objects'
  and cmd <> 'SELECT' and coalesce(qual,'') || coalesce(with_check,'') like '%card-photos%'$$, 'only the server writes photos');
select throws_ok($$insert into public.cards (owner_id, public_code, person_name, photo_path) values
  ('11111111-1111-4111-8111-111111111111', 'test-erase-card-2', 'X', '11111111-1111-4111-8111-111111111111/55555555-5555-4555-8555-555555555555.jpg')$$,
  '23514', null, 'a card cannot point at a missing file');
select * from finish();
rollback;
