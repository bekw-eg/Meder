-- Возврат попытки лимита, если действие не выполнилось по вине сервера.
--
-- Роут /c/[code]/location списывает лимиты (3 за 10 минут с клиента,
-- 20 на карточку, срочные уведомления) до записи геопозиции. Если запись
-- упала с 503, повтор нашедшего тоже тратил лимит, и после пары сбоев он
-- получал 429. Теперь роут возвращает списанные попытки при 503.
--
-- Удаляется самая свежая запись с этим ключом: для счётчика все записи
-- одного ключа равноценны. Блокировка та же, что в rate_limit_hit, поэтому
-- возврат не пересекается с параллельным списанием.
create function public.rate_limit_refund(p_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed bigint;
begin
  if p_key is null or char_length(p_key) not between 1 and 200 then
    raise exception 'rate_limit_refund: bad arguments' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));

  delete from public.rate_limit_hits
  where id = (
    select id from public.rate_limit_hits
    where key = p_key
    order by hit_at desc, id desc
    limit 1
  )
  returning id into removed;

  return removed is not null;
end;
$$;

revoke execute on function public.rate_limit_refund(text) from public, anon, authenticated;
grant execute on function public.rate_limit_refund(text) to service_role;
