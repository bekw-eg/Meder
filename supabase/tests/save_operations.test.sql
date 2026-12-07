begin;
select plan(14);

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

select throws_ok($$
  select public.save_card(to_jsonb(c) || '{"person_name":"Новая версия"}', '[]', '[{}]', c.id, c.updated_at)
  from public.cards c where c.public_code = 'demo-arman-7Kq2xP9m'
$$, '23502', null, 'ошибка контакта отменяет обновление карточки');
select is((select person_name from public.cards where public_code = 'demo-arman-7Kq2xP9m'),
  'Арман (тестовая карточка)', 'после отката осталось прежнее имя');
select is((select count(*) from public.contacts where card_id = '22222222-2222-4222-8222-222222222222'),
  2::bigint, 'после отката остались прежние контакты');
select throws_ok($$
  select public.save_card(to_jsonb(c) || '{"public_code":"new-audit-card-1234"}', '[]', '[{}]')
  from public.cards c where c.public_code = 'demo-arman-7Kq2xP9m'
$$, '23502', null, 'ошибка контакта отменяет создание карточки');
select is_empty($$ select id from public.cards where public_code = 'new-audit-card-1234' $$,
  'после сбоя создания нет неполной карточки');
select throws_ok($$
  select public.save_card(to_jsonb(c) || '{"public_code":"new-audit-card-1234","pin_hash":null}', '[]', '[]')
  from public.cards c where c.public_code = 'demo-arman-7Kq2xP9m'
$$, '23514', 'PIN access requires a PIN', 'карточка в режиме ПИН не сохраняется без кода');
select throws_ok($$
  select public.save_card(to_jsonb(c), '[]', '[]', c.id, c.updated_at - interval '1 second')
  from public.cards c where c.public_code = 'demo-arman-7Kq2xP9m'
$$, '40001', null, 'старая версия формы не может перезаписать карточку');
select throws_ok($$
  select public.save_scan_location('11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222', repeat('a', 64), 1, 2, '[]')
$$, '42501', null, 'роль пользователя не может записать координаты и задания');

reset role;
set local role service_role;
insert into public.scan_log (id, card_id, scan_session_hash)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', repeat('a', 64));

select throws_ok($$
  select public.save_scan_location('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '22222222-2222-4222-8222-222222222222', repeat('a', 64), 1, 2, '[{}]')
$$, '23502', null, 'ошибка очереди откатывает запись координат');
select is((select lat from public.scan_log where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  null::double precision, 'после сбоя координаты можно отправить снова');
select is(public.save_scan_location('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '22222222-2222-4222-8222-222222222222', repeat('a', 64), 1, 2,
  '[{"id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","batch_id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","chat_id":1234,"envelope":"test"}]'),
  'saved', 'повтор фиксирует координаты вместе с заданием на доставку');
select is((select count(*) from public.telegram_outbox where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  1::bigint, 'в очереди одно задание по координатам');
select is(public.save_scan_location('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '22222222-2222-4222-8222-222222222222', repeat('a', 64), 3, 4, '[]'),
  'already_sent', 'свой повтор не меняет записанные координаты');
select is(public.save_scan_location('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '22222222-2222-4222-8222-222222222222', repeat('b', 64), 3, 4, '[]'),
  'scan_required', 'чужой сеанс не получает подтверждение записи');

reset role;
select * from finish();
rollback;
