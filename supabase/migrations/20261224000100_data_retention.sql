-- Удаление и сроки хранения, на которые можно положиться.
--
-- 1. Файлы фото пишет и удаляет только сервер. Раньше владелец мог обратиться
--    к Storage напрямую: файл с неподходящим именем, пустой файл или удалённое
--    привязанное фото останавливали резервную копию фотографий всех семей, а
--    токен удалённого аккаунта ещё час загружал файлы. Читать свои фото владелец
--    может, как и раньше: по этой политике кабинет подписывает ссылки.
-- 2. Карточка ссылается только на существующий файл.
-- 3. Непривязанные файлы (сбой удаления или сохранения) сервер находит сам.
-- 4. Просроченные записи удаляет задание по часам, а не случайный запрос.
-- 5. Журнал входов Supabase Auth не хранит почту удалённых аккаунтов.
--
-- Применять после выкладки кода: старая версия сайта пишет фото от имени
-- владельца и без этих политик не сможет их загрузить.

drop policy if exists "card-photos: owner insert" on storage.objects;
drop policy if exists "card-photos: owner update" on storage.objects;
drop policy if exists "card-photos: owner delete" on storage.objects;

create or replace function public.check_card_photo_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.photo_path is null then
    return new;
  end if;

  -- Старые записи могут ссылаться на чужую папку или пропавший файл: остальные
  -- поля такой карточки сохранять можно.
  if tg_op = 'UPDATE' then
    if new.photo_path is not distinct from old.photo_path and new.owner_id = old.owner_id then
      return new;
    end if;
  end if;

  if split_part(new.photo_path, '/', 1) <> new.owner_id::text then
    raise check_violation using message = 'card photo path must belong to the card owner';
  end if;
  if not exists (select from storage.objects where bucket_id = 'card-photos' and name = new.photo_path) then
    raise check_violation using message = 'card photo file does not exist';
  end if;
  return new;
end;
$$;

-- Файл сутки ни к чему не привязан: форма сохраняет фото и карточку одним запросом.
create function public.orphaned_card_photos() returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'card-photos' and o.created_at < now() - interval '1 day'
    and not exists (select from public.cards c where c.photo_path = o.name)
  order by o.created_at limit 100;
$$;
revoke all on function public.orphaned_card_photos() from public, anon, authenticated;
grant execute on function public.orphaned_card_photos() to service_role;

-- Очереди обычно чистит обработчик Telegram, счётчики — случайный запрос. Если
-- обработчик стоит или запросов нет, записи не должны храниться бессрочно.
create function meder_ops.purge_expired() returns void
language plpgsql security invoker set search_path = '' as $$
begin
  perform public.move_telegram_jobs_to_undelivered(
    array(select id from public.telegram_outbox where expires_at <= now()), 'expired');
  update public.team_outbox set failed_at = now(), failure = 'expired'
    where failed_at is null and expires_at <= now();
  delete from public.team_outbox where failed_at <= now() - interval '1 day';
  delete from public.telegram_undelivered where created_at < now() - interval '30 days';
  delete from public.rate_limit_hits where hit_at < now() - interval '1 day';
  delete from public.pin_attempts where attempted_at < now() - interval '1 day';
  delete from public.telegram_link_codes where expires_at < now() - interval '1 day';
end;
$$;
revoke all on function meder_ops.purge_expired() from public, anon, authenticated, service_role;
select cron.schedule('meder-purge-expired', '27 * * * *', 'select meder_ops.purge_expired()');

-- Отдельное задание: схемой auth управляет Supabase, её изменение не должно
-- остановить остальную очистку. Записи действующих аккаунтов не трогаем.
select cron.schedule('meder-forget-deleted-accounts', '37 * * * *', $job$
  delete from auth.audit_log_entries
  where coalesce(nullif(payload->'traits'->>'user_id', ''), payload->>'actor_id') <> '00000000-0000-0000-0000-000000000000'
    and not exists (select from auth.users u
      where u.id::text = coalesce(nullif(payload->'traits'->>'user_id', ''), payload->>'actor_id'))
$job$);
