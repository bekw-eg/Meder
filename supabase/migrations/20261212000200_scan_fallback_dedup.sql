-- Запасная склейка повторных открытий для браузеров без cookie.
--
-- proxy.ts выдаёт cookie meder_scan при каждом открытии /c/<code>. Если браузер
-- её не сохраняет (встроенный браузер мессенджера, строгий приватный режим),
-- каждая перезагрузка приходит с новым идентификатором, и склейка по
-- scan_session_hash не срабатывает. В режиме «Пропал» каждая такая
-- перезагрузка давала срочное уведомление до потолка 30 в час.
--
-- Сервер не может отличить «браузер без cookie» от первого визита, поэтому
-- запасная проверка применяется к любому публичному открытию, не совпавшему
-- по сеансу: если за последние 5 минут карточку уже открывали с того же
-- адреса (rate_key — HMAC от IP, тот же ключ, что у лимита открытий) и того
-- же типа устройства (user_agent_short), открытие пишется в журнал
-- отдельной строкой со своим сеансом, но is_new = false: уведомление не
-- уходит повторно.
--
-- Новых идентификаторов нет: используется уже существующая таблица
-- rate_limit_hits (записи живут не дольше суток), в scan_log ничего не
-- добавляется. Подделать ключ клиент не может: rate_key считает сервер.
-- Отдельная строка нужна, чтобы второй браузер (например, обычный браузер
-- после встроенного) мог отправить геопозицию по своему сеансу.
--
-- Риск: два разных человека за одним NAT с одинаковым типом устройства в
-- течение 5 минут дадут одно уведомление об открытии вместо двух. Их звонки
-- и геопозиция по-прежнему уведомляют отдельно.
create or replace function public.record_card_scan(
  p_card_id uuid,
  p_level public.access_level,
  p_user_agent_short text default null,
  p_via text default null,
  p_session_hash text default null,
  p_rate_key text default null
)
returns table (scan_id uuid, is_new boolean)
language plpgsql
set search_path = ''
as $$
declare
  found_id uuid;
  is_repeat boolean := false;
begin
  if p_session_hash is not null and p_level in ('public', 'emergency') then
    perform pg_advisory_xact_lock(hashtextextended(
      'scan-session:' || p_card_id::text || ':' || p_level::text || ':' || p_session_hash, 0
    ));

    select id into found_id
    from public.scan_log
    where card_id = p_card_id and scan_session_hash = p_session_hash
      and access_level = p_level and scanned_at >= now() - interval '30 seconds'
    order by scanned_at desc
    limit 1;

    if found_id is not null then
      return query select found_id, false;
      return;
    end if;
  end if;

  if p_level = 'public' and p_rate_key is not null then
    if public.rate_limit_hit('scan:' || p_card_id::text || ':' || p_rate_key, 12, 600) > 12 then
      return query select null::uuid, false;
      return;
    end if;

    is_repeat := public.rate_limit_hit(
      'scan-seen:' || p_card_id::text || ':' || p_rate_key || ':' || md5(coalesce(p_user_agent_short, '')),
      1, 300
    ) > 1;
  end if;

  insert into public.scan_log (card_id, access_level, user_agent_short, via, scan_session_hash)
  values (p_card_id, p_level, p_user_agent_short, p_via, p_session_hash)
  returning id into found_id;
  return query select found_id, not is_repeat;
end;
$$;

revoke execute on function public.record_card_scan(uuid, public.access_level, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.record_card_scan(uuid, public.access_level, text, text, text, text)
  to service_role;
