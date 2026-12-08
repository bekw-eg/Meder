-- Склейка повторных открытий без cookie и возврат попытки лимита.
begin;
select plan(13);

create temporary table opened (step text primary key, scan_id uuid, is_new boolean);

-- Браузер без cookie: proxy выдаёт новый идентификатор при каждой загрузке.
insert into opened select 'first', scan_id, is_new from public.record_card_scan(
  '22222222-2222-4222-8222-222222222222', 'public', 'Android · Chrome',
  p_session_hash => repeat('c', 64), p_rate_key => 'pgtapFallbackClientAA');
insert into opened select 'reload', scan_id, is_new from public.record_card_scan(
  '22222222-2222-4222-8222-222222222222', 'public', 'Android · Chrome',
  p_session_hash => repeat('d', 64), p_rate_key => 'pgtapFallbackClientAA');

select is((select is_new from opened where step = 'first'), true, 'первое открытие уведомляет');
select is((select is_new from opened where step = 'reload'), false,
  'перезагрузка без cookie с того же адреса и устройства не уведомляет повторно');
select isnt((select scan_id from opened where step = 'reload'), (select scan_id from opened where step = 'first'),
  'у нового сеанса своя запись, чтобы геопозиция шла по его cookie');
select is(
  (select scan_session_hash from public.scan_log where id = (select scan_id from opened where step = 'reload')),
  repeat('d', 64), 'запись привязана к сеансу этого браузера'
);

insert into opened select 'same-session', scan_id, is_new from public.record_card_scan(
  '22222222-2222-4222-8222-222222222222', 'public', 'Android · Chrome',
  p_session_hash => repeat('d', 64), p_rate_key => 'pgtapFallbackClientAA');
select is((select scan_id from opened where step = 'same-session'), (select scan_id from opened where step = 'reload'),
  'с cookie повтор по-прежнему получает ту же запись');
select is((select is_new from opened where step = 'same-session'), false, 'и не уведомляет');

select is(
  (select is_new from public.record_card_scan(
    '22222222-2222-4222-8222-222222222222', 'public', 'iPhone · Safari',
    p_session_hash => repeat('e', 64), p_rate_key => 'pgtapFallbackClientAA')),
  true, 'другой тип устройства с того же адреса уведомляет'
);
select is(
  (select is_new from public.record_card_scan(
    '22222222-2222-4222-8222-222222222222', 'public', 'Android · Chrome',
    p_session_hash => repeat('f', 64), p_rate_key => 'pgtapFallbackClientBB')),
  true, 'тот же тип устройства с другого адреса уведомляет'
);
select is(
  (select is_new from public.record_card_scan(
    '22222222-2222-4222-8222-222222222222', 'emergency', 'Android · Chrome',
    p_session_hash => repeat('1', 64))),
  true, 'экстренный доступ склеивается только по сеансу, как раньше'
);

-- Через 5 минут тот же адрес и устройство снова уведомляют.
update public.rate_limit_hits set hit_at = hit_at - interval '6 minutes'
where key like 'scan-seen:22222222-2222-4222-8222-222222222222:pgtapFallbackClientAA:%';
select is(
  (select is_new from public.record_card_scan(
    '22222222-2222-4222-8222-222222222222', 'public', 'Android · Chrome',
    p_session_hash => repeat('2', 64), p_rate_key => 'pgtapFallbackClientAA')),
  true, 'после окна в 5 минут открытие снова уведомляет'
);

-- Возврат попытки лимита.
select public.rate_limit_hit('location:pgtap-card:pgtap-client', 3, 600) from generate_series(1, 3);
select is(public.rate_limit_refund('location:pgtap-card:pgtap-client'), true, 'попытка возвращается');
select is(public.rate_limit_hit('location:pgtap-card:pgtap-client', 3, 600), 3,
  'после возврата следующая попытка снова укладывается в лимит');

set local role authenticated;
select throws_ok($$ select public.rate_limit_refund('location:pgtap-card:pgtap-client') $$,
  '42501', null, 'пользователь не может вернуть себе попытки');
reset role;

select * from finish();
rollback;
