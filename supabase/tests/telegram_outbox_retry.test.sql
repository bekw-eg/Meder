-- Очередь Telegram успевает повторить отправку при запуске планировщика
-- раз в 5 минут (.github/workflows/telegram-outbox.yml), даже с опозданием.
-- now() внутри транзакции не меняется, поэтому «время идёт» сдвигом
-- next_attempt_at и expires_at задания назад.
begin;
select plan(7);

update public.profiles set telegram_chat_id = 4242001
where id = '11111111-1111-4111-8111-111111111111';

insert into public.telegram_outbox (batch_id, card_id, chat_id, envelope)
values ('66666666-6666-4666-8666-666666666666', '22222222-2222-4222-8222-222222222222', 4242001, 'encrypted-placeholder');

select is(
  (select expires_at - now() from public.telegram_outbox where batch_id = '66666666-6666-4666-8666-666666666666'),
  interval '30 minutes', 'задание живёт 30 минут'
);

-- Первая попытка — сразу из after() в роуте, она не удалась.
select is(
  (select attempts from public.claim_telegram_outbox('66666666-6666-4666-8666-666666666666')),
  1, 'первая попытка из after()'
);

-- Запуск «на 5-й минуте» опоздал ещё на 5 минут.
update public.telegram_outbox
set next_attempt_at = next_attempt_at - interval '10 minutes', expires_at = expires_at - interval '10 minutes'
where batch_id = '66666666-6666-4666-8666-666666666666';
select is(
  (select attempts from public.claim_telegram_outbox()
   where batch_id = '66666666-6666-4666-8666-666666666666'),
  2, 'первый повтор планировщиком на 10-й минуте'
);

-- Запуск «на 10-й минуте» тоже опоздал на 5 минут — 20-я минута.
update public.telegram_outbox
set next_attempt_at = next_attempt_at - interval '10 minutes', expires_at = expires_at - interval '10 minutes'
where batch_id = '66666666-6666-4666-8666-666666666666';
select is(
  (select attempts from public.claim_telegram_outbox()
   where batch_id = '66666666-6666-4666-8666-666666666666'),
  3, 'второй повтор планировщиком на 20-й минуте'
);

update public.telegram_outbox
set next_attempt_at = next_attempt_at - interval '5 minutes', expires_at = expires_at - interval '5 minutes'
where batch_id = '66666666-6666-4666-8666-666666666666';
select is(
  (select attempts from public.claim_telegram_outbox()
   where batch_id = '66666666-6666-4666-8666-666666666666'),
  4, 'третий повтор на 25-й минуте'
);
select ok(
  (select next_attempt_at - now() <= interval '5 minutes' from public.telegram_outbox
   where batch_id = '66666666-6666-4666-8666-666666666666'),
  'ожидание перед следующей попыткой короче интервала планировщика'
);

update public.telegram_outbox
set next_attempt_at = next_attempt_at - interval '5 minutes', expires_at = expires_at - interval '5 minutes'
where batch_id = '66666666-6666-4666-8666-666666666666';
select * from public.claim_telegram_outbox();
select is(
  (select count(*) from public.telegram_outbox where batch_id = '66666666-6666-4666-8666-666666666666'),
  0::bigint, 'через 30 минут недоставленное задание удаляется'
);

select * from finish();
rollback;
