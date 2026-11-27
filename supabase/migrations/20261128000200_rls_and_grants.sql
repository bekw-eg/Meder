-- Meder: права доступа и RLS.
--
-- При создании проекта была включена опция «Grant API access to new tables
-- automatically». Чтобы поведение не зависело от неё, сначала забираем ВСЕ
-- права у anon и authenticated, затем выдаём их точечно.
--
-- Итог:
--   anon          — нет доступа ни к одной таблице и функции;
--   authenticated — только свои строки (RLS), только нужные колонки;
--   service_role  — серверный код Next.js (публичный просмотр карточки,
--                   журнал сканирований, ПИН, Telegram).

-- ---------------------------------------------------------------------------
-- 1. Забираем всё
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- И для объектов, которые появятся в будущих миграциях.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- ---------------------------------------------------------------------------
-- 2. service_role (обходит RLS, но всё равно нуждается в GRANT)
-- ---------------------------------------------------------------------------
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------------
-- 3. authenticated: точечные права по колонкам
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;

-- profiles: telegram_chat_id меняет только сервер (иначе можно подставить чужой чат).
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

-- cards: owner_id и last_notified_at владелец менять не может.
grant select, delete on public.cards to authenticated;
grant insert (
  public_code, owner_id, person_name, birth_year, photo_url, summary,
  do_list, dont_list, public_fields, pin_hash, is_active, consent_at
) on public.cards to authenticated;
grant update (
  public_code, person_name, birth_year, photo_url, summary,
  do_list, dont_list, public_fields, pin_hash, is_active, consent_at
) on public.cards to authenticated;

grant select, insert, update, delete on public.medical_flags to authenticated;
grant select, insert, update, delete on public.contacts to authenticated;

-- Журнал владелец только читает; пишет сервер.
grant select on public.scan_log to authenticated;

-- telegram_link_codes и pin_attempts: у authenticated прав нет вообще.

-- ---------------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.cards enable row level security;
alter table public.medical_flags enable row level security;
alter table public.contacts enable row level security;
alter table public.scan_log enable row level security;
alter table public.telegram_link_codes enable row level security;
alter table public.pin_attempts enable row level security;

-- profiles
create policy "profiles: owner reads own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles: owner updates own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- cards
create policy "cards: owner reads own"
  on public.cards for select to authenticated
  using (owner_id = (select auth.uid()));

-- Карточку нельзя создать без явного согласия владельца.
create policy "cards: owner creates own with consent"
  on public.cards for insert to authenticated
  with check (owner_id = (select auth.uid()) and consent_at is not null);

create policy "cards: owner updates own"
  on public.cards for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and consent_at is not null);

create policy "cards: owner deletes own"
  on public.cards for delete to authenticated
  using (owner_id = (select auth.uid()));

-- medical_flags
create policy "medical_flags: owner manages"
  on public.medical_flags for all to authenticated
  using (exists (
    select 1 from public.cards c
    where c.id = medical_flags.card_id and c.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.cards c
    where c.id = medical_flags.card_id and c.owner_id = (select auth.uid())
  ));

-- contacts
create policy "contacts: owner manages"
  on public.contacts for all to authenticated
  using (exists (
    select 1 from public.cards c
    where c.id = contacts.card_id and c.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.cards c
    where c.id = contacts.card_id and c.owner_id = (select auth.uid())
  ));

-- scan_log
create policy "scan_log: owner reads own cards"
  on public.scan_log for select to authenticated
  using (exists (
    select 1 from public.cards c
    where c.id = scan_log.card_id and c.owner_id = (select auth.uid())
  ));

-- telegram_link_codes, pin_attempts: политик нет => для authenticated пусто.

-- ---------------------------------------------------------------------------
-- 5. Функции
-- ---------------------------------------------------------------------------

-- Атомарная замена меток и контактов карточки при сохранении формы.
-- security invoker: работает с правами владельца, RLS действует.
create function public.replace_card_details(
  p_card_id uuid,
  p_flags jsonb,
  p_contacts jsonb
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.cards
    where id = p_card_id and owner_id = (select auth.uid())
  ) then
    raise exception 'card not found' using errcode = 'P0002';
  end if;

  delete from public.medical_flags where card_id = p_card_id;
  delete from public.contacts where card_id = p_card_id;

  insert into public.medical_flags (card_id, type, note, visible_level, position)
  select
    p_card_id,
    (f ->> 'type')::public.medical_flag_type,
    coalesce(f ->> 'note', ''),
    coalesce((f ->> 'visible_level')::public.visibility_level, 'medic'),
    (ord - 1)::smallint
  from jsonb_array_elements(coalesce(p_flags, '[]'::jsonb)) with ordinality as t (f, ord);

  insert into public.contacts (card_id, name, relation, phone, priority)
  select
    p_card_id,
    c ->> 'name',
    coalesce(c ->> 'relation', ''),
    c ->> 'phone',
    (ord - 1)::integer
  from jsonb_array_elements(coalesce(p_contacts, '[]'::jsonb)) with ordinality as t (c, ord);
end;
$$;

-- Отвязать Telegram от своего профиля.
create function public.unlink_telegram()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set telegram_chat_id = null where id = (select auth.uid());
$$;

-- Лимит попыток ввода ПИН: не более p_max за p_window на карточку.
-- Возвращает true, если попытка разрешена (и записывает её).
-- Блокировка строки карточки делает проверку атомарной при параллельных запросах.
create function public.try_pin_attempt(
  p_card_id uuid,
  p_max integer default 5,
  p_window interval default interval '15 minutes'
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
begin
  perform 1 from public.cards where id = p_card_id for update;
  if not found then
    return false;
  end if;

  -- Старые попытки больше не нужны.
  delete from public.pin_attempts
  where card_id = p_card_id and attempted_at < now() - interval '1 day';

  select count(*) into recent
  from public.pin_attempts
  where card_id = p_card_id and attempted_at > now() - p_window;

  if recent >= p_max then
    return false;
  end if;

  insert into public.pin_attempts (card_id) values (p_card_id);
  return true;
end;
$$;

-- Антидребезг уведомлений: true, если прошло больше p_seconds с прошлого
-- уведомления по этой карточке (и отметка обновлена).
create function public.claim_scan_notification(
  p_card_id uuid,
  p_seconds integer default 60
)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    update public.cards
    set last_notified_at = now()
    where id = p_card_id
      and (last_notified_at is null
           or last_notified_at < now() - make_interval(secs => p_seconds))
    returning 1
  )
  select exists (select 1 from claimed);
$$;

-- ---------------------------------------------------------------------------
-- 6. Права на функции
-- ---------------------------------------------------------------------------
-- Supabase выдаёт EXECUTE на новые функции через собственные default
-- privileges, поэтому ещё раз забираем права ПОСЛЕ создания функций
-- и выдаём точечно. Каждая новая функция в будущих миграциях — так же.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.replace_card_details(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.unlink_telegram() to authenticated;
grant execute on function public.try_pin_attempt(uuid, integer, interval) to service_role;
grant execute on function public.claim_scan_notification(uuid, integer) to service_role;
