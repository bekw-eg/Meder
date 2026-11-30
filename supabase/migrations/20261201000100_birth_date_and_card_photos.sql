-- Meder: добавление полной даты рождения (birth_date) и загрузки фото карточки в приватный Storage-бакет.

-- ---------------------------------------------------------------------------
-- 1. Новые колонки на public.cards
-- ---------------------------------------------------------------------------
alter table public.cards
  add column if not exists birth_date date
    check (birth_date is null or (birth_date >= date '1900-01-01' and birth_date <= date '2100-12-31')),
  add column if not exists photo_path text
    check (
      photo_path is null
      or (
        photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
        and char_length(photo_path) <= 120
      )
    );

-- Точечные права для authenticated на новые колонки.
grant insert (birth_date, photo_path) on public.cards to authenticated;
grant update (birth_date, photo_path) on public.cards to authenticated;

-- Пересоздаём триггер updated_at, чтобы учитывать birth_date и photo_path.
drop trigger if exists cards_set_updated_at on public.cards;

create trigger cards_set_updated_at
  before update of
    public_code, person_name, birth_year, birth_date, photo_url, photo_path,
    summary, do_list, dont_list, public_fields, pin_hash, is_active, consent_at
  on public.cards
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Приватный бакет card-photos (доступ к файлам — только через signed URL или владельца)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'card-photos',
  'card-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "card-photos: owner select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'card-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "card-photos: owner insert"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'card-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "card-photos: owner update"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'card-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'card-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "card-photos: owner delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'card-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
