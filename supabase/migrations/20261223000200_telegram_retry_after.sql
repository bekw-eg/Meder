-- Повторы очереди Telegram.
--
-- 1. Повторы идут весь срок жизни задания. Предел в 5 попыток рассчитывался на
--    запуск раз в 5 минут; с ежеминутным таймером (20261220000100) он кончался
--    на 6-й минуте, и при сбое Telegram подлиннее тревога лежала без отправки
--    до истечения 30 минут. Теперь паузы 30 с, 1, 2 и дальше по 4 минуты.
-- 2. Ответ 429 откладывает чат на столько, сколько просит Telegram.
-- 3. Задание для отвязанного чата или выключенной карточки — отмена, а не сбой:
--    раньше оно ждало 30 минут, попадало в недоставленные и поднимало тревогу.
-- 4. Задание, которое отправляется прямо сейчас, не записывается в
--    недоставленные: next_attempt_at после захвата всегда в будущем.

create or replace function public.claim_telegram_outbox(p_batch_id uuid default null)
returns setof public.telegram_outbox
language plpgsql
set search_path = ''
as $$
begin
  delete from public.telegram_outbox job
  using public.cards card, public.profiles owner
  where card.id = job.card_id and owner.id = card.owner_id
    and not (card.is_active and (job.chat_id is not distinct from owner.telegram_chat_id or exists (
      select 1 from public.telegram_recipients r
      where r.owner_id = card.owner_id and r.chat_id = job.chat_id
    )));

  perform public.move_telegram_jobs_to_undelivered(
    array(select id from public.telegram_outbox where expires_at <= now() and next_attempt_at <= now()),
    'expired'
  );

  if random() < 0.01 then
    delete from public.telegram_undelivered where created_at < now() - interval '30 days';
  end if;

  -- Привязка проверяется ещё раз: её могли убрать между запросами.
  return query
    with due as (
      select job.id
      from public.telegram_outbox job
      join public.cards card on card.id = job.card_id
      join public.profiles owner on owner.id = card.owner_id
      where (p_batch_id is null or job.batch_id = p_batch_id)
        and job.next_attempt_at <= now()
        and job.expires_at > now()
        and card.is_active
        and (job.chat_id = owner.telegram_chat_id or exists (
          select 1 from public.telegram_recipients r
          where r.owner_id = card.owner_id and r.chat_id = job.chat_id
        ))
      order by job.next_attempt_at, job.id
      limit 24
      for update of job skip locked
    )
    update public.telegram_outbox job
    set attempts = job.attempts + 1,
        next_attempt_at = now() + interval '30 seconds' * power(2, least(job.attempts, 3))
    from due where job.id = due.id
    returning job.*;
end;
$$;

-- Telegram ответил 429: до конца паузы в этот чат не пишет ни одна из очередей.
-- Пауза не длиннее срока задания, иначе просроченное висело бы невидимым.
create function public.defer_telegram_chat(p_chat_id bigint, p_seconds integer)
returns void
language sql
set search_path = ''
as $$
  update public.telegram_outbox
  set next_attempt_at = least(now() + make_interval(secs => p_seconds), expires_at)
  where chat_id = p_chat_id and next_attempt_at < least(now() + make_interval(secs => p_seconds), expires_at);
  update public.team_outbox
  set next_attempt_at = least(now() + make_interval(secs => p_seconds), expires_at)
  where chat_id = p_chat_id and failed_at is null
    and next_attempt_at < least(now() + make_interval(secs => p_seconds), expires_at);
$$;

revoke execute on function public.defer_telegram_chat(bigint, integer) from public, anon, authenticated;
grant execute on function public.defer_telegram_chat(bigint, integer) to service_role;
