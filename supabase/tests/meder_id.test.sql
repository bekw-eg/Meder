begin;
select plan(20);

-- Isolated card in the local demo account.
insert into public.cards (id,owner_id,public_code,bracelet_code,person_name)
  values ('bbbbbbbb-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111',
          'test-main-meder-id','test-band-meder-id','Meder ID');
create function pg_temp.test_card() returns uuid language sql as
  $$select 'bbbbbbbb-0000-4000-8000-000000000001'::uuid$$;
grant execute on function pg_temp.test_card() to authenticated;

select is((select count(*)::int from public.card_carriers where card_id=pg_temp.test_card()),2,
  'original QR and band registered at creation');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',true);
select is_empty($$select id from public.card_carriers where card_id=pg_temp.test_card()$$,'another account cannot read codes');
select throws_ok($$select public.manage_carrier(pg_temp.test_card(),'create',p_label=>'X')$$,'P0002',null,
  'another account cannot issue codes');

select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
select throws_ok($$update public.card_carriers set code='test-manual-code'$$,'42501',null,'owner cannot choose arbitrary accessory codes');
select throws_ok($$select public.manage_carrier(pg_temp.test_card(),'create',p_label=>'   ')$$,'22023',null,'empty label refused');
select public.manage_carrier(pg_temp.test_card(),'create',p_label=>'Backpack');
select public.manage_carrier(pg_temp.test_card(),'create',p_label=>'Jacket');
select throws_ok($$select public.manage_carrier(pg_temp.test_card(),'create',p_label=>'backpack')$$,'23505',null,'duplicate name refused');
select is((select count(distinct code)::int from public.card_carriers where card_id=pg_temp.test_card()),4,'each item has its own code');
select throws_ok($$select public.manage_carrier(card_id,'delete',id,updated_at) from public.card_carriers
  where card_id=pg_temp.test_card() and kind='main'$$,'22023',null,'cannot delete primary slot');
select throws_ok($$select public.manage_carrier(card_id,'disable',id,updated_at-interval '1 second') from public.card_carriers
  where card_id=pg_temp.test_card() and label='Backpack'$$,'P0002',null,'stale updates rejected');
reset role;
create temporary table before_change as select * from public.card_carriers where card_id=pg_temp.test_card();
create function pg_temp.scan(label_arg text) returns uuid language sql as $$
  select scan_id from public.record_card_scan(pg_temp.test_card(),'public',
    p_session_hash=>repeat('a',64),p_rate_key=>'carrier-test',
    p_carrier_revision=>(select revision from before_change where label=label_arg))
$$;
select isnt(pg_temp.scan('Jacket'),pg_temp.scan('Backpack'),'same browser does not merge openings of different items');
select is(pg_temp.scan('Backpack'),pg_temp.scan('Backpack'),'repeat of same link is deduplicated');
select public.manage_carrier(card_id,'disable',id,updated_at) from before_change where label='Jacket';
select is(pg_temp.scan('Jacket'),null::uuid,'disabled code cannot create a scan');
select is((select count(*)::int from public.card_carriers where enabled and card_id=pg_temp.test_card()),3,'all other links remain active');
select public.manage_carrier(card_id,'rename',id,updated_at,'Blue pack') from before_change where label='Backpack';
select is((select carrier_label from public.scan_log where id=pg_temp.scan('Backpack')),'Backpack','rename preserves log');
select public.manage_carrier(card_id,'reissue',id,updated_at) from public.card_carriers where card_id=pg_temp.test_card() and label='Blue pack';
select is(pg_temp.scan('Backpack'),null::uuid,'old revision cannot create a scan');
select throws_ok($$update public.cards set public_code=(select code from before_change where label='Backpack')
  where id=pg_temp.test_card()$$,'23505',null,'retired codes cannot be registered again');
update public.cards set public_code='test-new-main-meder-id' where id=pg_temp.test_card();
select is((select code from public.card_carriers where card_id=pg_temp.test_card() and kind='main'),
  'test-new-main-meder-id','normal reissue updates primary slot');
select is((select enabled from public.card_carriers where card_id=pg_temp.test_card() and label='Jacket'),
  false,'normal reissue does not reactivate missing items');
set local role authenticated;
select is((select count(*)::int from public.carrier_activity(pg_temp.test_card()) where earlier),2,
  'owner sees prior activity after disabling or reissuing a code');
select set_config('request.jwt.claims','{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',true);
select is_empty($$select * from public.carrier_activity(pg_temp.test_card())$$,'activity summary respects owner isolation');
reset role;
select * from finish();
rollback;
