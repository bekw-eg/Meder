-- Seed для ЛОКАЛЬНОЙ разработки (supabase db reset).
-- Все данные выдуманы. Не запускайте этот файл на боевом проекте:
-- он создаёт пользователя с известным паролем.
--
-- Вход в кабинет:  demo@meder.test / meder-demo-2026
-- Карточка:        /c/demo-arman-7Kq2xP9m
-- ПИН медика:      2468

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-4111-8111-111111111111',
  'authenticated', 'authenticated',
  'demo@meder.test',
  extensions.crypt('meder-demo-2026', extensions.gen_salt('bf')),
  now(),
  '{"provider": "email", "providers": ["email"]}',
  '{"display_name": "Демо-родитель"}',
  now(), now(),
  '', '', '', ''
);

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider,
  last_sign_in_at, created_at, updated_at
) values (
  gen_random_uuid(),
  '11111111-1111-4111-8111-111111111111',
  '11111111-1111-4111-8111-111111111111',
  '{"sub": "11111111-1111-4111-8111-111111111111", "email": "demo@meder.test", "email_verified": true}',
  'email',
  now(), now(), now()
);

-- Профиль создаётся триггером on_auth_user_created.

insert into public.cards (
  id, public_code, bracelet_code, owner_id, person_name, birth_year, summary,
  do_list, dont_list, public_fields, pin_hash, medic_access, is_active, consent_at
) values (
  '22222222-2222-4222-8222-222222222222',
  'demo-arman-7Kq2xP9m',
  'demo-arman-band-4Hx7Wc',
  '11111111-1111-4111-8111-111111111111',
  'Арман (тестовая карточка)',
  2017,
  'У меня аутизм, я почти не говорю. Если я один — я потерялся. Пожалуйста, позвоните маме.',
  array[
    'Говорите спокойно и коротко',
    'Отведите в тихое место',
    'Позвоните маме по кнопке ниже'
  ],
  array[
    'Не трогайте и не обнимайте без предупреждения',
    'Не кричите',
    'Не оставляйте одного'
  ],
  '{"birth_year": true}',
  -- scrypt-хэш тестового ПИН 2468
  'scrypt$16384$8$1$us221voDXHW4Zh5vpZfI1w$HXnebKhEoyaHqQ7XdvQ3L4p5Vaj1gWbySMveQRto0tM',
  -- Режим ПИН: на нём построен основной e2e-сценарий; экстренный доступ
  -- тест включает сам.
  'pin',
  true,
  now()
);

insert into public.medical_flags (card_id, type, note, visible_level, position) values
  ('22222222-2222-4222-8222-222222222222', 'autism',
   'Расстройство аутистического спектра. Боится громких звуков.', 'public', 0),
  ('22222222-2222-4222-8222-222222222222', 'epilepsy',
   'Редкие приступы. Препарат: вальпроевая кислота (выдуманные данные).', 'medic', 1),
  ('22222222-2222-4222-8222-222222222222', 'allergy',
   'Аллергия на пенициллин (выдуманные данные).', 'medic', 2);

insert into public.contacts (card_id, name, relation, phone, priority) values
  ('22222222-2222-4222-8222-222222222222', 'Айгерим', 'мама', '+7 700 000 00 01', 0),
  ('22222222-2222-4222-8222-222222222222', 'Ерлан', 'папа', '+7 700 000 00 02', 1);
