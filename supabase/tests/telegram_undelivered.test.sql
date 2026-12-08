-- Недоставленные уведомления не пропадают молча, заблокированный чат
-- отвязывается (и вместе с ним экстренный доступ без кода), а владелец видит
-- свои записи без номеров чатов.
begin;
select plan(14);

update public.profiles set telegram_chat_id = 5151001
where id = '11111111-1111-4111-8111-111111111111';
insert into public.telegram_recipients (owner_id, chat_id, label)
values ('11111111-1111-4111-8111-111111111111', 5151002, 'Бабушка');

-- Просроченное задание владельцу и живое задание получателю.
insert into public.telegram_outbox (id, batch_id, card_id, chat_id, envelope, expires_at)
values
  ('77777777-7777-4777-8777-777777777701', '77777777-7777-4777-8777-777777777700',
   '22222222-2222-4222-8222-222222222222', 5151001, 'x', now() - interval '1 minute'),
  ('77777777-7777-4777-8777-777777777702', '77777777-7777-4777-8777-777777777700',
   '22222222-2222-4222-8222-222222222222', 5151002, 'x', now() + interval '20 minutes');

select is(
  (select count(*)::int from public.claim_telegram_outbox() where chat_id = 5151002), 1,
  'живое задание получателя захвачено'
);
select is(
  (select count(*)::int from public.telegram_outbox where chat_id = 5151001), 0,
  'просроченное задание ушло из очереди'
);
select is(
  (select reason from public.telegram_undelivered where chat_id = 5151001), 'expired',
  'и записано как недоставленное (expired)'
);
select is(
  (select owner_id::text from public.telegram_undelivered where chat_id = 5151001),
  '11111111-1111-4111-8111-111111111111', 'с владельцем карточки'
);

select is(
  (select failures_last_hour from public.telegram_outbox_health()), 1,
  'health: просроченное считается сбоем'
);

-- Бабушка заблокировала бота.
select ok(public.drop_blocked_telegram_chat(5151002), 'заблокированный чат отвязан');
select is(
  (select count(*)::int from public.telegram_recipients where chat_id = 5151002), 0,
  'получатель удалён'
);
select is(
  (select recipient_label from public.telegram_undelivered where chat_id = 5151002 and reason = 'blocked'), 'Бабушка',
  'задание для него записано как blocked с подписью получателя'
);
select is(
  (select failures_last_hour from public.telegram_outbox_health()), 1,
  'health: заблокированный чат — не сбой системы'
);

-- Владелец заблокировал бота: экстренному доступу больше некого уведомить.
select ok(public.drop_blocked_telegram_chat(5151001), 'чат владельца отвязан');
select is(
  (select telegram_chat_id from public.profiles where id = '11111111-1111-4111-8111-111111111111'), null,
  'у профиля не осталось чата'
);

-- Права.
set local role anon;
select throws_ok($$ select * from public.telegram_undelivered $$, '42501', null, 'anon: нет доступа');
reset role;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);
select is(
  (select count(*)::int from public.telegram_undelivered), 2,
  'владелец видит свои недоставленные'
);
select throws_ok(
  $$ select chat_id from public.telegram_undelivered $$, '42501', null,
  'номер чата владельцу не отдаётся'
);
reset role;

select * from finish();
rollback;
