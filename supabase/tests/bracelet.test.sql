-- Статус NFC-браслета: отдельный код, защита от перехвата кода и очередь
-- сообщений команде. Опирается на seed.sql (владелец 1111..., карточка 2222...).
begin;
select plan(18);

-- ------------------------------------------------------------ коды браслета
select is(
  (select bracelet_code from public.cards where id = '22222222-2222-4222-8222-222222222222'),
  'demo-arman-band-4Hx7Wc', 'у демо-карточки код браслета из seed'
);

insert into public.cards (id, public_code, owner_id, person_name)
values ('33333333-3333-4333-8333-333333333333', 'pgtap-second-card-01', '11111111-1111-4111-8111-111111111111', 'Вторая');

select ok(
  (select bracelet_code ~ '^[0-9a-f]{32}$' from public.cards where id = '33333333-3333-4333-8333-333333333333'),
  'новая карточка сразу получает случайный код браслета'
);

select throws_ok(
  $$ update public.cards set public_code = 'demo-arman-band-4Hx7Wc' where id = '33333333-3333-4333-8333-333333333333' $$,
  '23505', null, 'код QR не может совпасть с чужим кодом браслета'
);
select throws_ok(
  $$ update public.cards set bracelet_code = 'demo-arman-7Kq2xP9m' where id = '33333333-3333-4333-8333-333333333333' $$,
  '23505', null, 'код браслета не может совпасть с чужим кодом QR'
);
select throws_ok(
  $$ update public.cards set bracelet_code = public_code where id = '22222222-2222-4222-8222-222222222222' $$,
  '23514', null, 'код браслета не может совпасть со своим кодом QR'
);
select lives_ok(
  $$ update public.cards set public_code = 'pgtap-second-card-02' where id = '33333333-3333-4333-8333-333333333333' $$,
  'обычный перевыпуск QR работает'
);

-- ------------------------------------------------------------ права
select ok(
  has_column_privilege('authenticated', 'public.cards', 'bracelet_lost_since', 'UPDATE')
    and has_column_privilege('authenticated', 'public.cards', 'bracelet_notify_team', 'UPDATE')
    and has_column_privilege('authenticated', 'public.cards', 'bracelet_code', 'UPDATE'),
  'владелец может менять статус и код своего браслета'
);
select ok(
  not has_table_privilege('authenticated', 'public.team_outbox', 'select')
    and not has_table_privilege('authenticated', 'public.team_outbox', 'insert'),
  'вошедший пользователь не видит очередь сообщений команде'
);
select ok(
  not has_function_privilege('authenticated', 'public.claim_team_outbox(uuid)', 'execute'),
  'вошедший пользователь не может разбирать очередь команды'
);

-- ------------------------------------------------------------ очередь команды
insert into public.team_outbox (id, card_id, chat_id, envelope)
values ('44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', -100500, 'encrypted-placeholder');

select is(
  (select expires_at - now() from public.team_outbox where id = '44444444-4444-4444-8444-444444444444'),
  interval '24 hours', 'сообщение команде повторяется в течение суток'
);
select is(
  (select attempts from public.claim_team_outbox('44444444-4444-4444-8444-444444444444')),
  1, 'первая попытка сразу'
);
select is_empty(
  $$ select id from public.claim_team_outbox('44444444-4444-4444-8444-444444444444') $$,
  'повтор не раньше срока'
);

select is(
  (select pending from public.team_outbox_health()), 1, 'ждущее сообщение видно в состоянии очереди'
);

-- Прошли сутки без доставки: это сбой, а не тихое удаление.
update public.team_outbox set expires_at = now() - interval '1 second', next_attempt_at = now() - interval '1 minute'
where id = '44444444-4444-4444-8444-444444444444';
select is_empty($$ select id from public.claim_team_outbox() $$, 'просроченное не отправляется');
select is(
  (select failure from public.team_outbox where id = '44444444-4444-4444-8444-444444444444'),
  'expired', 'просроченное записано как сбой'
);
select is((select pending from public.team_outbox_health()), 0, 'после сбоя в очереди ничего не ждёт');
select is((select failures_last_hour from public.team_outbox_health()), 1, 'сбой за час виден планировщику');
select ok(
  not has_function_privilege('authenticated', 'public.team_outbox_health()', 'execute'),
  'вошедший пользователь не видит состояние очереди команды'
);

select * from finish();
rollback;
