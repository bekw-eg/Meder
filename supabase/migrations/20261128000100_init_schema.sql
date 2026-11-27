-- Meder: базовая схема.
-- Данные о здоровье — особая категория: храним минимум, всё под RLS,
-- публичный просмотр карточки идёт только через серверный код (service_role).

-- ---------------------------------------------------------------------------
-- Типы
-- ---------------------------------------------------------------------------
create type public.medical_flag_type as enum (
  'pacemaker',
  'epilepsy',
  'autism',
  'cerebral_palsy',
  'diabetes',
  'allergy',
  'other'
);

-- Кто видит медицинскую метку: любой по QR или только медик по ПИН-коду.
create type public.visibility_level as enum ('public', 'medic');

-- С каким уровнем доступа открыли карточку.
create type public.access_level as enum ('public', 'medic');

-- ---------------------------------------------------------------------------
-- Общая функция для updated_at
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: один профиль на пользователя auth.users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  telegram_chat_id bigint unique,
  created_at timestamptz not null default now()
);

comment on column public.profiles.telegram_chat_id is
  'Чат владельца в Telegram. Устанавливается только сервером после /start <код>.';

-- Профиль создаётся автоматически при регистрации.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- cards: карточка человека
-- ---------------------------------------------------------------------------
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  -- Случайный URL-safe код из QR. Не угадывается перебором.
  public_code text not null unique
    check (public_code ~ '^[A-Za-z0-9_-]{12,64}$'),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  person_name text not null check (char_length(btrim(person_name)) between 1 and 80),
  birth_year smallint check (birth_year is null or birth_year between 1900 and 2100),
  photo_url text check (photo_url is null or (photo_url ~ '^https://' and char_length(photo_url) <= 500)),
  summary text not null default '' check (char_length(summary) <= 300),
  do_list text[] not null default '{}' check (cardinality(do_list) <= 10),
  dont_list text[] not null default '{}' check (cardinality(dont_list) <= 10),
  -- Какие необязательные поля видит любой по QR, например {"birth_year": true, "photo": false}.
  public_fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(public_fields) = 'object'),
  -- Хэш ПИН-кода для медика (scrypt). Сам ПИН не хранится.
  pin_hash text check (pin_hash is null or char_length(pin_hash) <= 255),
  -- false = QR отозван: карточка по коду не открывается.
  is_active boolean not null default true,
  -- Когда владелец дал явное согласие на хранение и показ данных.
  consent_at timestamptz,
  -- Антидребезг уведомлений в Telegram (заполняет только сервер).
  last_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index cards_owner_id_idx on public.cards (owner_id);

-- Только содержательные поля: служебный last_notified_at не трогает updated_at.
create trigger cards_set_updated_at
  before update of
    public_code, person_name, birth_year, photo_url, summary,
    do_list, dont_list, public_fields, pin_hash, is_active, consent_at
  on public.cards
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- medical_flags: медицинские метки карточки
-- ---------------------------------------------------------------------------
create table public.medical_flags (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  type public.medical_flag_type not null,
  note text not null default '' check (char_length(note) <= 300),
  visible_level public.visibility_level not null default 'medic',
  position smallint not null default 0
);

create index medical_flags_card_id_idx on public.medical_flags (card_id);

-- ---------------------------------------------------------------------------
-- contacts: кому звонить
-- ---------------------------------------------------------------------------
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  relation text not null default '' check (char_length(relation) <= 40),
  phone text not null check (phone ~ '^\+?[0-9][0-9 ()-]{4,22}$'),
  -- 0 = главный контакт, он виден всем по QR.
  priority integer not null default 0 check (priority between 0 and 100)
);

create index contacts_card_id_idx on public.contacts (card_id, priority);

-- ---------------------------------------------------------------------------
-- scan_log: журнал открытий карточки (пишет только сервер)
-- ---------------------------------------------------------------------------
create table public.scan_log (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  scanned_at timestamptz not null default now(),
  access_level public.access_level not null default 'public',
  lat double precision check (lat is null or lat between -90 and 90),
  lng double precision check (lng is null or lng between -180 and 180),
  accuracy_m real check (accuracy_m is null or accuracy_m >= 0),
  user_agent_short text check (user_agent_short is null or char_length(user_agent_short) <= 120)
);

create index scan_log_card_scanned_idx on public.scan_log (card_id, scanned_at desc);

-- ---------------------------------------------------------------------------
-- telegram_link_codes: одноразовые коды привязки Telegram (только сервер)
-- ---------------------------------------------------------------------------
create table public.telegram_link_codes (
  code text primary key check (code ~ '^[A-Za-z0-9_-]{16,64}$'),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create index telegram_link_codes_owner_idx on public.telegram_link_codes (owner_id);

-- ---------------------------------------------------------------------------
-- pin_attempts: попытки ввода ПИН (лимит 5 за 15 минут на карточку)
-- ---------------------------------------------------------------------------
create table public.pin_attempts (
  id bigint generated always as identity primary key,
  card_id uuid not null references public.cards (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index pin_attempts_card_time_idx on public.pin_attempts (card_id, attempted_at desc);
