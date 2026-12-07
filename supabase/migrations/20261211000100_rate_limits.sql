-- Meder: ограничение частоты для публичных роутов карточки.
--
-- Публичные роуты (/c/[code], /emergency, /call, /seizure, /location) доступны
-- любому, кто знает код с наклейки. Без лимитов можно завалить родителя
-- срочными уведомлениями или подделать геопозицию. Здесь — общий счётчик:
-- сервер передаёт ключ (например, «маршрут + карточка + клиент»), функция
-- атомарно считает попытки в окне.
--
-- IP-адреса не хранятся: ключ клиента — HMAC от адреса с серверным секретом
-- (src/lib/rate-limit.ts). Записи живут не больше суток.

create table public.rate_limit_hits (
  id bigint generated always as identity primary key,
  key text not null check (char_length(key) between 1 and 200),
  hit_at timestamptz not null default now()
);

create index rate_limit_hits_key_time_idx on public.rate_limit_hits (key, hit_at desc);
create index rate_limit_hits_time_idx on public.rate_limit_hits (hit_at);

comment on table public.rate_limit_hits is
  'Счётчики лимитов публичных роутов. Только через rate_limit_hit(); IP не хранится.';

alter table public.rate_limit_hits enable row level security;
revoke all on public.rate_limit_hits from anon, authenticated;

-- Возвращает номер попытки в окне (1, 2, …). Попытка разрешена, если номер
-- не больше p_max. Ровно одна попытка сверх лимита тоже записывается и
-- возвращает p_max + 1 — по ней сервер один раз сообщает «слишком много»;
-- дальше функция возвращает p_max + 2 и ничего не пишет, поэтому таблица
-- не растёт под нагрузкой.
create function public.rate_limit_hit(
  p_key text,
  p_max integer,
  p_window_s integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
begin
  if p_key is null or char_length(p_key) not between 1 and 200 or p_max < 1 or p_window_s not between 1 and 86400 then
    raise exception 'rate_limit_hit: bad arguments' using errcode = '22023';
  end if;

  -- Параллельные запросы с одним ключом выстраиваются в очередь до конца транзакции.
  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));

  -- Изредка чистим всё старше суток: самое длинное окно — час.
  if random() < 0.01 then
    delete from public.rate_limit_hits where hit_at < now() - interval '1 day';
  end if;

  select count(*) into recent
  from public.rate_limit_hits
  where key = p_key and hit_at > now() - make_interval(secs => p_window_s);

  if recent <= p_max then
    insert into public.rate_limit_hits (key) values (p_key);
  end if;

  return recent + 1;
end;
$$;

revoke execute on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
