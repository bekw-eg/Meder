begin;
select plan(14);

update public.cards set is_active = true, public_code = 'rescue-demo-code-1234'
  where id = '22222222-2222-4222-8222-222222222222';
insert into public.scan_log(id,card_id,scan_session_hash,via,access_level)
  values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','22222222-2222-4222-8222-222222222222',repeat('a',64),'qr','public');

create function pg_temp.visitor() returns jsonb language sql as $$
  select jsonb_build_object('session',repeat('a',64),'code','rescue-demo-code-1234','scan','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
$$;
create function pg_temp.command(op text) returns jsonb language sql as $$
  select jsonb_build_object('id','cccccccc-cccc-4ccc-8ccc-cccccccccccc','action',op,'text','North entrance','key',op)
$$;
select is(public.rescue_command(pg_temp.visitor(),pg_temp.command('start'),'[]')#>>'{incident,messages,0,text}',
  'North entrance','first message is committed even without Telegram');
select is(jsonb_array_length(public.rescue_command(pg_temp.visitor(),pg_temp.command('start'),'[]')#>'{incident,messages}'),
  1,'retry does not duplicate a message');
select is(public.rescue_command(pg_temp.visitor(),pg_temp.command('reply'),'[]')->>'error','wait','cooldown between messages');
select is(public.rescue_command(pg_temp.visitor() || '{"session":"bad"}',pg_temp.command('read'),'[]')->>'error',
  'scan','invalid session cannot read');
select is(public.rescue_command(pg_temp.visitor(),pg_temp.command('leave'),'[]')->>'error','scan','visitor cannot impersonate family');
select is(public.rescue_command('{"owner":"dddddddd-dddd-4ddd-8ddd-dddddddddddd"}',pg_temp.command('ack'),'[]')->>'error',
  'unavailable','different owner cannot acknowledge');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","role":"authenticated"}',true);
select is_empty($$ select id from public.rescue_incidents $$,'different owner cannot read');
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
select is((select count(*)::int from public.rescue_incidents where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),1,'owner can read');
select throws_ok($$select session_hash from public.rescue_incidents$$,'42501',null,'owner cannot read visitor credentials');
select throws_ok($$select public.rescue_command('{}','{}','[]')$$,'42501',null,'no direct RPC for authenticated users');
reset role;

update public.rescue_incidents set messages = (select jsonb_agg(jsonb_build_object(
  'side','visitor','key',i,'text','Test','at',now()-interval '20 seconds')) from generate_series(1,5) i)
where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
select is(public.rescue_command(pg_temp.visitor(),pg_temp.command('reply'),'[]')->>'error','limit','only five visitor messages');
update public.rescue_incidents set expires_at = now() - interval '1 second'
where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
select is(public.rescue_command(pg_temp.visitor(),pg_temp.command('read'),'[]'),'{}'::jsonb,'expired chat hidden from visitor');
select is(public.rescue_command('{"owner":"11111111-1111-4111-8111-111111111111"}',pg_temp.command('reply'),'[]')->>'error',
  'expired','expired chat cannot be reopened by a reply');
set local role authenticated;
select is_empty($$select id from public.rescue_incidents where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'$$,'expired messages unavailable to owner');
reset role;
select * from finish();
rollback;
