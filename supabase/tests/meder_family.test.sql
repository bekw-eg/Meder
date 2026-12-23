begin;
select no_plan();
create function pg_temp.owner_id() returns uuid language sql as $$select '11111111-1111-4111-8111-111111111111'::uuid$$;
create function pg_temp.member_id() returns uuid language sql as $$select 'ffeeffee-0000-4000-8000-111111111111'::uuid$$;
create function pg_temp.card_id() returns uuid language sql as $$select 'ffeeffee-0000-4000-8000-222222222222'::uuid$$;
grant execute on function pg_temp.card_id to authenticated;
insert into auth.users(id, email, raw_user_meta_data) values (pg_temp.member_id(),'family@meder.test','{}');
insert into public.cards(id,owner_id,person_name,public_code,pin_hash,bracelet_code) values
  (pg_temp.card_id(),pg_temp.owner_id(),'Test','family-main-test','owner-hash','family-band-test');

select is(public.invite_family(pg_temp.member_id(),pg_temp.card_id(),'x@y.example','X','viewer',0),'denied','non-owner cannot invite');
select is(public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'Demo@meder.test','X','viewer',0),'self','self invitation rejected');
select throws_ok($$select public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'family@meder.test','X','sitter',0)$$,
  '23514',null,'cannot make an unlimited sitter');
select public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'Family@meder.test','Test','sitter',8);
select is(public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'family@meder.test','X','viewer',0),'duplicate','case insensitive deduplication');

create function pg_temp.manage(actor uuid, op text, r public.family_role default 'viewer', h integer default 0)
returns text language sql as $$
  select public.manage_family(actor,id,revision,op,r,h) from public.family_members where card_id=pg_temp.card_id();
$$;
select is(pg_temp.manage(pg_temp.member_id(),'accept'),'denied','unverified email denied');
update auth.users set email_confirmed_at=now() where id=pg_temp.member_id();
select is(pg_temp.manage(pg_temp.owner_id(),'accept'),'denied','forwarded link insufficient');
update public.family_members set deadline=now()-interval '1 second' where card_id=pg_temp.card_id();
select is(pg_temp.manage(pg_temp.member_id(),'accept'),'denied','expired invite');
select public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'family@meder.test','Test','sitter',8);
create temp table stale as select id,revision from public.family_members where card_id=pg_temp.card_id();
select is(pg_temp.manage(pg_temp.member_id(),'accept'),'ok','accept');
select is(pg_temp.manage(pg_temp.member_id(),'accept'),'denied','single use');
select is((select deadline-accepted_at from public.family_members where card_id=pg_temp.card_id()),interval '8 hours','starts on acceptance');
select is((select public.manage_family(pg_temp.owner_id(),id,revision,'change','editor') from stale),'denied','stale revision cannot promote');
select is(pg_temp.manage(pg_temp.member_id(),'change','editor'),'denied','member cannot elevate privileges');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"ffeeffee-0000-4000-8000-111111111111","role":"authenticated"}',true);
select is_empty($$select * from public.cards where id=pg_temp.card_id()$$,'member cannot query raw card');
select is_empty($$select * from public.family_members where card_id=pg_temp.card_id()$$,'member cannot read roster');
select is_empty($$select * from public.family_events where card_id=pg_temp.card_id()$$,'member cannot read history');
select throws_ok($$select public.manage_family(gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'accept')$$,'42501',null,'no direct RPC');
select throws_ok($$delete from public.family_members$$,'42501',null,'no direct writes');
reset role;
select ok(not has_function_privilege('anon','public.edit_family_card(uuid,uuid,uuid,timestamptz,jsonb,jsonb,jsonb)','execute'),'no anon edit');
select ok(not has_function_privilege('authenticated','public.queue_family_review(uuid,timestamptz,bigint,uuid,text)','execute'),'no client scheduling');

create function pg_temp.edit(expected timestamptz default now()) returns text language sql as $$
  select public.edit_family_card(pg_temp.member_id(),id,revision,expected,
    '{"person_name":"New","birth_year":2007,"summary":"Care","do_list":[],"dont_list":[],"medications":"","rescue_meds":"","communicator":[],"pin_hash":"injected","public_code":"injected","is_active":false}',
    '[{"id":null,"type":"other","visible_level":"medic"}]','[{"name":"Test","phone":"+77770000001"}]')
    from public.family_members where card_id=pg_temp.card_id();
$$;
select is(pg_temp.edit(),'denied','sitter cannot write');
update public.family_members set deadline=now()-interval '1 second' where card_id=pg_temp.card_id();
select is(pg_temp.manage(pg_temp.owner_id(),'change','editor'),'denied','expired member cannot be revived');
select public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'family@meder.test','Test','viewer',0);
select is(pg_temp.manage(pg_temp.member_id(),'accept'),'ok','viewer accepts');
select is(pg_temp.edit(),'denied','viewer cannot write');
select is(pg_temp.manage(pg_temp.owner_id(),'change','editor'),'ok','owner promotes');
select is(pg_temp.edit(now()-interval '1 day'),'conflict','stale content rejected');
select is(pg_temp.edit(),'ok','editor can write');
select ok((select pin_hash='owner-hash' and public_code='family-main-test' and is_active and person_name='New'
  from public.cards where id=pg_temp.card_id()),'owner fields unchanged');
select is((select count(*)::int from public.family_events where card_id=pg_temp.card_id() and kind='edit'),1,'one audit entry');

-- Only the owner decides which flags every passer-by can see.
insert into public.cards(id,owner_id,person_name,public_code,bracelet_code) values
  ('ffeeffee-0000-4000-8000-333333333333',pg_temp.owner_id(),'Other','family-other-test','family-other-band');
delete from public.medical_flags where card_id=pg_temp.card_id();
insert into public.medical_flags(id,card_id,type,note,visible_level,position) values
  ('ffeeffee-0000-4000-8000-00000000000a',pg_temp.card_id(),'allergy','Nuts','public',0),
  ('ffeeffee-0000-4000-8000-00000000000b',pg_temp.card_id(),'epilepsy','Secret','medic',1),
  ('ffeeffee-0000-4000-8000-00000000000c',pg_temp.card_id(),'other','Shown','public',2),
  ('ffeeffee-0000-4000-8000-00000000000d','ffeeffee-0000-4000-8000-333333333333','other','Foreign','public',0);
create function pg_temp.edit_flags(flags jsonb) returns text language sql as $$
  select public.edit_family_card(pg_temp.member_id(),f.id,f.revision,c.updated_at,
    '{"person_name":"New","summary":"Care","do_list":[],"dont_list":[],"medications":"","rescue_meds":"","communicator":[]}',
    flags,'[{"name":"Test","phone":"+77770000001"}]')
    from public.family_members f join public.cards c on c.id=f.card_id where f.card_id=pg_temp.card_id();
$$;
select is(pg_temp.edit_flags('[
  {"id":"ffeeffee-0000-4000-8000-00000000000b","type":"epilepsy","note":"Edited","visible_level":"public"},
  {"id":"ffeeffee-0000-4000-8000-00000000000a","type":"allergy","note":"Nuts, milk","visible_level":"medic"},
  {"id":"ffeeffee-0000-4000-8000-00000000000c","type":"diabetes","note":"Retyped","visible_level":"public"},
  {"id":"ffeeffee-0000-4000-8000-00000000000d","type":"other","note":"Foreign id","visible_level":"public"},
  {"id":null,"type":"autism","note":"Added","visible_level":"public"}]'),'ok','editor saves flags');
select results_eq($$select note,visible_level::text from public.medical_flags where card_id=pg_temp.card_id() order by position$$,
  $$values ('Edited','medic'),('Nuts, milk','public'),('Retyped','medic'),('Foreign id','medic'),('Added','medic')$$,
  'editor changes text but never visibility');
select is(pg_temp.edit_flags('[{"type":"allergy","note":"","visible_level":"public"}]'),'denied','request without flag ids is refused');
select is((select count(*)::int from public.medical_flags where card_id=pg_temp.card_id()),5,'and changes nothing');
select is(pg_temp.manage(pg_temp.member_id(),'leave'),'ok','member can leave');
select public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'family@meder.test','Test','editor',0);
select is(pg_temp.manage(pg_temp.member_id(),'decline'),'ok','member can decline');
select public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'family@meder.test','Test','editor',0);
select is(pg_temp.manage(pg_temp.owner_id(),'revoke'),'ok','owner cancels pending invite');

-- Limit and deadline.
create temp table invited as select public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'m'||n||'@meder.test','M','viewer',0) as result
  from generate_series(1,13) n;
select results_eq($$select count(*)::int, count(*) filter (where result='full')::int from invited$$,$$values (13,1)$$,'at most 12 members and invitations');
select ok((select bool_and(deadline=created_at+interval '48 hours') from public.family_members where card_id=pg_temp.card_id()),'invitation lasts 48 hours');
update public.family_members set deadline=now()-interval '1 second' where card_id=pg_temp.card_id() and email='m1@meder.test';
select isnt(public.invite_family(pg_temp.owner_id(),pg_temp.card_id(),'m13@meder.test','M','viewer',0),'full','expired invitation frees a place');

select is(public.set_family_review(pg_temp.member_id(),pg_temp.card_id(),30,false),'denied','review is owner only');
update public.profiles set telegram_chat_id=7400033 where id=pg_temp.owner_id();
select is(public.set_family_review(pg_temp.owner_id(),pg_temp.card_id(),30,true),'ok','review created');
update public.family_reviews set due_at=now() where card_id=pg_temp.card_id();
select is((select chat_id from public.due_family_reviews() where card_id=pg_temp.card_id()),7400033::bigint,'only owner receives reminder');
select is(public.queue_family_review(pg_temp.card_id(),now(),777,gen_random_uuid(),'sealed'),false,'wrong chat denied');
select is(public.queue_family_review(pg_temp.card_id(),now(),7400033,gen_random_uuid(),'sealed'),true,'due reminder queued');
select is(public.queue_family_review(pg_temp.card_id(),now(),7400033,gen_random_uuid(),'sealed'),false,'duplicate worker skipped');
insert into public.card_checks(card_id,fingerprint,scanned_at,telegram,completed_at)
  values(pg_temp.card_id(),'example',now(),'skipped',now());
select is((select due_at from public.family_reviews where card_id=pg_temp.card_id()), now()+interval '30 days','new check resets schedule');
select is_empty($$select * from public.telegram_outbox where card_id=pg_temp.card_id()$$,'superseded reminder cancelled');
update public.family_reviews set due_at=now() where card_id=pg_temp.card_id();
select is(public.queue_family_review(pg_temp.card_id(),now(),7400033,gen_random_uuid(),'sealed'),true,'queue next reminder');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
select lives_ok($$delete from public.cards where id=pg_temp.card_id()$$,'owner can delete a card with a queued reminder');
reset role;
select is_empty($$select * from public.telegram_outbox where card_id=pg_temp.card_id()$$,'card removal also purges pending job');
select is_empty($$select * from public.family_events where card_id=pg_temp.card_id()$$,'card deletion clears history');
select is_empty($$select * from public.family_reviews where card_id=pg_temp.card_id()$$,'card deletion clears schedule');
select * from finish();
rollback;
