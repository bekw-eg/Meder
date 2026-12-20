begin;
select plan(14);
select ok(not has_schema_privilege('authenticated','meder_ops','usage'),'scheduler state is private');
select ok(not has_function_privilege('anon','public.claim_telegram_tick(text)','execute'),'anon cannot claim');
select ok(not has_function_privilege('authenticated','public.claim_telegram_tick(text)','execute'),'ordinary session cannot claim');
select ok(has_function_privilege('service_role','public.claim_telegram_tick(text)','execute'),'only server can redeem');
select ok(not has_function_privilege('service_role','meder_ops.telegram_tick()','execute'),'server cannot mint');
insert into meder_ops.telegram_ticks(request_id,token_hash,sent_at)
values (-1,sha256(convert_to(repeat('a',64),'UTF8')),clock_timestamp()),
       (-2,sha256(convert_to(repeat('b',64),'UTF8')),now()-interval '1 minute');
select is(public.claim_telegram_tick(''),false,'empty');
select is(public.claim_telegram_tick(repeat('c',64)),false,'unknown');
select is(public.claim_telegram_tick(repeat('b',64)),false,'expired');
select is(public.claim_telegram_tick(repeat('a',64)),true,'accepted');
select is(public.claim_telegram_tick(repeat('a',64)),false,'cannot replay');
select ok((select token_hash is null and claimed_at is not null from meder_ops.telegram_ticks where request_id=-1),'claim clears digest');
-- pg_net sends only after commit. This test always rolls back.
delete from meder_ops.telegram_ticks;
select meder_ops.telegram_tick();
select meder_ops.telegram_tick();
select is((select count(*)::int from meder_ops.telegram_ticks),1,'adjacent ticks coalesce');
select ok((select public.claim_telegram_tick(q.headers->>'X-Meder-Tick')
  from net.http_request_queue q join meder_ops.telegram_ticks t on t.request_id=q.id),'worker can claim the generated ticket');
select is(public.telegram_tick_healthy(),false,'no healthy heartbeat before an HTTP acknowledgement');
select * from finish();
rollback;
