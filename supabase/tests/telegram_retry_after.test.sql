-- Очередь Telegram: повторы на весь срок жизни задания, пауза по retry_after,
-- отменённые задания. now() внутри транзакции не меняется, поэтому «проходит
-- минута» — это сдвиг времени задания назад.
begin;
select plan(17);

update public.profiles set telegram_chat_id = 6161001
where id = '11111111-1111-4111-8111-111111111111';
insert into public.telegram_recipients (owner_id, chat_id, label)
values ('11111111-1111-4111-8111-111111111111', 6161002, 'Бабушка');
delete from public.telegram_outbox;
delete from public.telegram_undelivered;

create function pg_temp.add_job(p_chat bigint, p_next interval default '0', p_expires interval default '30 minutes')
returns uuid language sql as $$
  insert into public.telegram_outbox (batch_id, card_id, chat_id, envelope, next_attempt_at, expires_at)
  values (gen_random_uuid(), '22222222-2222-4222-8222-222222222222', p_chat, 'x', now() + p_next, now() + p_expires)
  returning id;
$$;

-- Telegram не отвечает полчаса, планировщик запускается каждую минуту.
create function pg_temp.minutes_with_attempts() returns integer[] language plpgsql as $$
declare
  result integer[] := '{}';
begin
  perform pg_temp.add_job(6161001);
  for minute in 0..29 loop
    if exists (select from public.claim_telegram_outbox()) then result := result || minute; end if;
    update public.telegram_outbox set next_attempt_at = next_attempt_at - interval '1 minute',
      expires_at = expires_at - interval '1 minute';
  end loop;
  return result;
end;
$$;
create temp table outage as select pg_temp.minutes_with_attempts() as minutes;
select ok((select minutes[array_upper(minutes, 1)] >= 25 from outage),
  'повторы идут до конца срока: ' || (select minutes::text from outage));
select ok((select max(b - a) <= 5 from outage, unnest(minutes[:array_upper(minutes, 1) - 1], minutes[2:]) as gap(a, b)),
  'пауза между повторами не длиннее 5 минут');
select ok((select cardinality(minutes) <= 12 from outage), 'но повторов не больше 12');

-- Просроченное задание записывается как недоставленное, а отправляемое прямо сейчас — нет.
delete from public.telegram_outbox;
delete from public.telegram_undelivered;
select pg_temp.add_job(6161001, '20 seconds', '-1 second');
select is_empty($$ select id from public.claim_telegram_outbox() $$, 'просроченное не отправляется');
select is((select count(*)::int from public.telegram_undelivered), 0,
  'пока идёт последняя попытка, задание не считается недоставленным');
update public.telegram_outbox set next_attempt_at = now();
select is_empty($$ select id from public.claim_telegram_outbox() $$, 'после неё — тоже не отправляется');
select results_eq($$ select reason, chat_id from public.telegram_undelivered $$,
  $$ values ('expired', 6161001::bigint) $$, 'и записано как недоставленное');

-- Получателя отвязали, пока задание ждало: это отмена, а не сбой.
delete from public.telegram_undelivered;
select pg_temp.add_job(6161002, '10 minutes');
select pg_temp.add_job(6161001);
delete from public.telegram_recipients where chat_id = 6161002;
select is((select count(*)::int from public.claim_telegram_outbox()), 1, 'задание владельца отправляется');
select is((select count(*)::int from public.telegram_outbox where chat_id = 6161002), 0,
  'задание отвязанного получателя убрано из очереди');
update public.cards set is_active = false where id = '22222222-2222-4222-8222-222222222222';
select is_empty($$ select id from public.claim_telegram_outbox() $$, 'выключенная карточка ничего не отправляет');
select results_eq(
  $$ select pending, failures_last_hour from public.telegram_outbox_health() $$,
  $$ values (0, 0) $$, 'отменённые задания не считаются сбоем');
update public.cards set is_active = true where id = '22222222-2222-4222-8222-222222222222';

-- 429: Telegram просит подождать. Пауза общая для всех заданий этого чата.
select pg_temp.add_job(6161001);
select pg_temp.add_job(6161001, '20 minutes');
insert into public.team_outbox (card_id, chat_id, envelope)
values ('22222222-2222-4222-8222-222222222222', 6161001, 'x'),
  ('22222222-2222-4222-8222-222222222222', 6161009, 'x');
select public.defer_telegram_chat(6161001, 600);
select results_eq(
  $$ select next_attempt_at - now() from public.telegram_outbox order by 1 $$,
  $$ values (interval '10 minutes'), (interval '20 minutes') $$, 'ближнее отложено, более позднее не приближено');
select is_empty($$ select id from public.claim_telegram_outbox() $$, 'раньше срока не отправляется');
select results_eq(
  $$ select chat_id from public.team_outbox where next_attempt_at <= now() $$,
  $$ values (6161009::bigint) $$, 'очередь команды: отложен только этот чат');
select public.defer_telegram_chat(6161001, 86400);
select ok((select bool_and(next_attempt_at = expires_at) from public.telegram_outbox),
  'пауза не прячет задание дольше срока его жизни');

select ok(not has_function_privilege('anon', 'public.defer_telegram_chat(bigint, integer)', 'execute')
  and not has_function_privilege('authenticated', 'public.defer_telegram_chat(bigint, integer)', 'execute'),
  'браузерным ролям функция недоступна');
select ok(has_function_privilege('service_role', 'public.defer_telegram_chat(bigint, integer)', 'execute'),
  'сервер может отложить чат');

select * from finish();
rollback;
