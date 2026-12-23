-- Тесты прав доступа. Запуск: npx supabase test db
-- Опираются на seed.sql (демо-владелец 1111... и карточка 2222...).
begin;

select plan(76);

-- Тест не должен зависеть от ручных проверок на локальном стенде
-- (всё внутри транзакции и откатывается в конце).
delete from public.pin_attempts where card_id = '22222222-2222-4222-8222-222222222222';
update public.cards set last_notified_at = null where id = '22222222-2222-4222-8222-222222222222';
insert into public.telegram_recipients (owner_id, chat_id, label)
values ('11111111-1111-4111-8111-111111111111', 777, 'Папа');

insert into storage.objects (bucket_id, name) values
  ('card-photos', '11111111-1111-4111-8111-111111111111/44444444-4444-4444-8444-444444444444.jpg');

-- ---------------------------------------------------------------- общие права
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
       and (has_table_privilege('anon', c.oid, 'select')
         or has_table_privilege('anon', c.oid, 'insert')
         or has_table_privilege('anon', c.oid, 'update')
         or has_table_privilege('anon', c.oid, 'delete')) $$,
  'anon не имеет прав ни на одну таблицу public'
);
select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute') $$,
  'anon не может выполнять ни одну функцию public'
);

-- Новая функция без явного grant недоступна вошедшим пользователям.
create function public.tmp_default_privileges_probe() returns int language sql as $$ select 1 $$;
select ok(
  not has_function_privilege('authenticated', 'public.tmp_default_privileges_probe()', 'execute'),
  'новые функции по умолчанию не выполняются ролью authenticated'
);

select ok(
  'emergency' = any(enum_range(null::public.access_level)::text[]),
  'в журнале есть уровень emergency (экстренный доступ)'
);

-- Второй пользователь, у которого нет карточек.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '33333333-3333-4333-8333-333333333333',
  'authenticated', 'authenticated', 'other@meder.test', '',
  '{}', '{}', now(), now());

select ok(
  exists (select 1 from public.profiles where id = '33333333-3333-4333-8333-333333333333'),
  'профиль создаётся триггером при регистрации'
);

-- ---------------------------------------------------------------- anon
set local role anon;

select throws_ok($$ select * from public.cards $$, '42501', null, 'anon: нет доступа к cards');
select throws_ok($$ select * from public.contacts $$, '42501', null, 'anon: нет доступа к contacts');
select throws_ok($$ select * from public.medical_flags $$, '42501', null, 'anon: нет доступа к medical_flags');
select throws_ok($$ select * from public.scan_log $$, '42501', null, 'anon: нет доступа к scan_log');
select throws_ok($$ select * from public.profiles $$, '42501', null, 'anon: нет доступа к profiles');
select throws_ok(
  $$ select public.try_pin_attempt('22222222-2222-4222-8222-222222222222') $$,
  '42501', null, 'anon: не может вызывать try_pin_attempt'
);
select throws_ok(
  $$ select public.rate_limit_hit('probe', 5, 60) $$,
  '42501', null, 'anon: не может вызывать rate_limit_hit'
);
select throws_ok($$ select * from public.rate_limit_hits $$, '42501', null, 'anon: нет доступа к rate_limit_hits');

reset role;

-- ---------------------------------------------------------------- владелец
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);

select is((select count(*)::int from public.cards), 1, 'владелец видит свою карточку');
select is((select count(*)::int from public.contacts), 2, 'владелец видит свои контакты');

select lives_ok(
  $$ update public.cards set photo_path = '11111111-1111-4111-8111-111111111111/44444444-4444-4444-8444-444444444444.jpg' $$,
  'владелец может привязать фото из своей папки'
);
select throws_ok(
  $$ update public.cards set photo_path = '11111111-1111-4111-8111-111111111111/55555555-5555-4555-8555-555555555555.jpg' $$,
  '23514', null, 'нельзя привязать фото, которого нет в хранилище'
);
select lives_ok($$ update public.cards set summary = summary $$, 'сохранение без смены фото его не проверяет');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('card-photos', '11111111-1111-4111-8111-111111111111/a+b.jpg') $$,
  '42501', null, 'владелец не пишет в хранилище напрямую'
);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'card-photos'
    and split_part(name, '/', 1) = '11111111-1111-4111-8111-111111111111'),
  1, 'владелец читает свои фото: по этому праву кабинет подписывает ссылки'
);
select throws_ok(
  $$ update public.cards set photo_path = '33333333-3333-4333-8333-333333333333/44444444-4444-4444-8444-444444444444.jpg' $$,
  '23514', null, 'путь фото при обновлении должен принадлежать владельцу карточки'
);
select throws_ok(
  $$ insert into public.cards (public_code, owner_id, person_name, consent_at, photo_path)
     values ('auditPhotoNew1234', auth.uid(), 'Тест фото', now(),
             '33333333-3333-4333-8333-333333333333/44444444-4444-4444-8444-444444444444.jpg') $$,
  '23514', null, 'путь фото при создании должен принадлежать владельцу карточки'
);

select throws_ok(
  $$ insert into public.scan_log (card_id) values ('22222222-2222-4222-8222-222222222222') $$,
  '42501', null, 'владелец не может писать в scan_log'
);
select throws_ok(
  $$ update public.scan_log set emergency_called_at = now() $$,
  '42501', null, 'владелец не может подделать отметку о звонке в журнале'
);
select throws_ok(
  $$ update public.scan_log set seizure_started_at = now() $$,
  '42501', null, 'владелец не может подделать отметку о приступе в журнале'
);
select throws_ok(
  $$ update public.profiles set telegram_chat_id = 42 $$,
  '42501', null, 'владелец не может сам подставить telegram_chat_id'
);
select throws_ok(
  $$ update public.cards set owner_id = '33333333-3333-4333-8333-333333333333' $$,
  '42501', null, 'владелец не может передать карточку другому'
);
select throws_ok(
  $$ insert into public.cards (public_code, owner_id, person_name)
     values ('no-consent-code-1', '11111111-1111-4111-8111-111111111111', 'Без согласия') $$,
  '42501', null, 'карточку нельзя создать без согласия (consent_at)'
);
select is((select count(*)::int from public.telegram_recipients), 1, 'владелец видит своих получателей');
select throws_ok(
  $$ select chat_id from public.telegram_recipients $$,
  '42501', null, 'владелец не видит chat_id получателей'
);
select throws_ok(
  $$ insert into public.telegram_recipients (owner_id, chat_id, label)
     values ('11111111-1111-4111-8111-111111111111', 42, 'Чужой чат') $$,
  '42501', null, 'владелец не может сам добавить чат получателя'
);
select throws_ok(
  $$ select * from public.pin_attempts $$,
  '42501', null, 'владелец не видит pin_attempts'
);
select throws_ok(
  $$ select public.try_pin_attempt('22222222-2222-4222-8222-222222222222') $$,
  '42501', null, 'владелец не может сам вызывать проверку ПИН'
);
select throws_ok(
  $$ select public.claim_scan_notification('22222222-2222-4222-8222-222222222222') $$,
  '42501', null, 'владелец не может трогать антидребезг уведомлений'
);

select lives_ok(
  $$ update public.cards set medic_access = 'break_glass' where id = '22222222-2222-4222-8222-222222222222' $$,
  'владелец переключает режим доступа медика'
);
select is(
  (select medic_access::text from public.cards where id = '22222222-2222-4222-8222-222222222222'),
  'break_glass', 'режим доступа медика сохранён'
);

select lives_ok(
  $$ update public.cards set missing_since = now() where id = '22222222-2222-4222-8222-222222222222' $$,
  'владелец включает режим «Пропал»'
);

select lives_ok(
  $$ update public.cards set seizure_timer_minutes = 5 where id = '22222222-2222-4222-8222-222222222222' $$,
  'владелец включает таймер приступа'
);
select throws_ok(
  $$ update public.cards set seizure_timer_minutes = 6 where id = '22222222-2222-4222-8222-222222222222' $$,
  '23514', null, 'порог таймера приступа больше 5 минут сохранить нельзя'
);

select lives_ok(
  $$ update public.cards set communicator = '{pain,drink,help}' where id = '22222222-2222-4222-8222-222222222222' $$,
  'владелец выбирает картинки коммуникатора'
);
select throws_ok(
  $$ update public.cards set communicator = '{pizza}' where id = '22222222-2222-4222-8222-222222222222' $$,
  '23514', null, 'неизвестную картинку коммуникатора сохранить нельзя'
);
select lives_ok(
  $$ update public.cards set communicator = '{exit,help}' where id = '22222222-2222-4222-8222-222222222222' $$,
  'картинка «Хочу выйти» (exit) сохраняется'
);
select throws_ok(
  $$ select public.rate_limit_hit('probe', 5, 60) $$,
  '42501', null, 'владелец не может вызывать rate_limit_hit'
);
select throws_ok($$ select * from public.rate_limit_hits $$, '42501', null, 'владелец не видит rate_limit_hits');

select lives_ok(
  $$ select public.replace_card_details(
       '22222222-2222-4222-8222-222222222222',
       '[{"type": "autism", "note": "", "visible_level": "public"}]',
       '[{"name": "Айгерим", "relation": "мама", "phone": "+7 700 000 00 01"}]') $$,
  'владелец заменяет метки и контакты одной функцией'
);
select is((select count(*)::int from public.contacts), 1, 'после замены остался один контакт');

reset role;

-- ---------------------------------------------------------------- чужой пользователь
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "33333333-3333-4333-8333-333333333333", "role": "authenticated"}', true);

select is((select count(*)::int from public.cards), 0, 'чужой пользователь не видит карточку');
select is_empty(
  $$ update public.cards set summary = 'взлом' where id = '22222222-2222-4222-8222-222222222222' returning id $$,
  'чужой пользователь не может изменить карточку'
);
select is_empty(
  $$ update public.cards set missing_since = null where id = '22222222-2222-4222-8222-222222222222' returning id $$,
  'чужой пользователь не может выключить режим «Пропал»'
);
select is_empty(
  $$ update public.cards set medic_access = 'pin' where id = '22222222-2222-4222-8222-222222222222' returning id $$,
  'чужой пользователь не может сменить режим доступа медика'
);
select throws_ok(
  $$ select public.replace_card_details('22222222-2222-4222-8222-222222222222', '[]', '[]') $$,
  'P0002', null, 'чужой пользователь не может заменить контакты'
);

reset role;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub": "33333333-3333-4333-8333-333333333333", "role": "authenticated"}', true);
select is((select count(*)::int from public.telegram_recipients), 0, 'чужой пользователь не видит получателей');
select is_empty(
  $$ delete from public.telegram_recipients returning id $$,
  'чужой пользователь не может удалить получателя'
);

select set_config('request.jwt.claims',
  '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}', true);
select lives_ok(
  $$ delete from public.telegram_recipients where label = 'Папа' $$,
  'владелец удаляет получателя'
);
select is((select count(*)::int from public.telegram_recipients), 0, 'получатель удалён');

reset role;

-- ---------------------------------------------------------------- сервер (service_role)
set local role service_role;

select is(
  (select is_new from public.record_card_scan(
    '22222222-2222-4222-8222-222222222222', 'public', 'Android · Chrome', p_session_hash => repeat('a', 64))),
  true, 'первое открытие браузера создаёт запись'
);
select is(
  (select is_new from public.record_card_scan(
    '22222222-2222-4222-8222-222222222222', 'public', 'Android · Chrome', p_session_hash => repeat('a', 64))),
  false, 'повтор в том же браузере получает существующую запись'
);
select is(
  (select is_new from public.record_card_scan(
    '22222222-2222-4222-8222-222222222222', 'public', 'Android · Chrome', p_session_hash => repeat('b', 64))),
  true, 'отдельный браузер получает свою запись при одинаковом user-agent'
);

insert into public.telegram_link_codes (code, owner_id, expires_at) values
  ('auditOwnerLinkAAAA', '11111111-1111-4111-8111-111111111111', now() + interval '5 minutes'),
  ('auditOwnerLinkBBBB', '33333333-3333-4333-8333-333333333333', now() + interval '5 minutes');
select is(
  (select outcome from public.redeem_telegram_link('auditOwnerLinkAAAA', 9988001)),
  'linked', 'свежий код привязывает чат'
);
select is(
  (select outcome from public.redeem_telegram_link('auditOwnerLinkBBBB', 9988001)),
  'conflict', 'чат с существующей привязкой не переходит к другому профилю'
);
select is(
  (select used_at from public.telegram_link_codes where code = 'auditOwnerLinkBBBB'),
  null::timestamptz, 'при конфликте код остаётся неиспользованным'
);

insert into public.telegram_outbox (batch_id, card_id, chat_id, envelope)
values ('55555555-5555-4555-8555-555555555555', '22222222-2222-4222-8222-222222222222', 9988001, 'encrypted-placeholder');
select is(
  (select attempts from public.claim_telegram_outbox('55555555-5555-4555-8555-555555555555')),
  1, 'воркер захватывает только готовое задание'
);
select is_empty(
  $$ select id from public.claim_telegram_outbox('55555555-5555-4555-8555-555555555555') $$,
  'повторный запрос не захватывает задание, пока не закончится ожидание'
);
update public.telegram_outbox set next_attempt_at = now() - interval '1 second';
select is(
  (select attempts from public.claim_telegram_outbox('55555555-5555-4555-8555-555555555555')),
  2, 'по истечении ожидания очередь повторяет незавершённую отправку'
);
select is(public.stop_telegram_chat(9988001), true, 'чат может отписаться от уведомлений');
update public.telegram_outbox set next_attempt_at = now() - interval '1 second';
select is_empty(
  $$ select id from public.claim_telegram_outbox('55555555-5555-4555-8555-555555555555') $$,
  'после отписки очередь не отдаёт сообщение'
);
update public.telegram_outbox set expires_at = now() - interval '1 second';
select * from public.claim_telegram_outbox();
select is((select count(*) from public.telegram_outbox), 0::bigint, 'просроченные задания удаляются');

select is(
  (select array_agg(public.try_pin_attempt('22222222-2222-4222-8222-222222222222'))
   from generate_series(1, 6)),
  array[true, true, true, true, true, false],
  'ПИН: 5 попыток разрешено, 6-я заблокирована'
);

select throws_ok(
  $$ insert into public.scan_log (card_id, via) values ('22222222-2222-4222-8222-222222222222', 'bluetooth') $$,
  '23514', null, 'источник открытия — только qr или nfc'
);

select is(
  public.claim_scan_notification('22222222-2222-4222-8222-222222222222'),
  true,
  'первое уведомление о сканировании отправляется'
);
select is(
  public.claim_scan_notification('22222222-2222-4222-8222-222222222222'),
  false,
  'повтор в течение 60 секунд подавляется'
);

-- Лимитер: 1..max — разрешено, max+1 — один раз «сверх лимита», дальше max+2 без записи.
select is(public.rate_limit_hit('test:key', 2, 600), 1, 'лимитер: первая попытка');
select is(public.rate_limit_hit('test:key', 2, 600), 2, 'лимитер: вторая попытка в пределах лимита');
select is(public.rate_limit_hit('test:key', 2, 600), 3, 'лимитер: первая попытка сверх лимита');
select is(public.rate_limit_hit('test:key', 2, 600), 4, 'лимитер: дальше — только «занято»');
select is(
  (select count(*)::int from public.rate_limit_hits where key = 'test:key'),
  3,
  'лимитер: сверх лимита таблица не растёт'
);

reset role;

select * from finish();
rollback;
