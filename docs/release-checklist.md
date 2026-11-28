# Чек-лист выпуска и проверки перед подачей

Дедлайн подачи: 8 декабря 2026, 23:59 (Астана).

## Деплой (Vercel)

- [ ] Framework Preset: **Next.js** (не «Other»), Root Directory пустой.
- [ ] Production-деплой из `main` в статусе **Ready**.
- [ ] Переменные окружения заданы (Production и Preview):
  `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
  `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`.
  `NEXT_PUBLIC_*` — тип Config, остальные — Secret. После изменения — Redeploy.
- [ ] Публичный адрес один и тот же в трёх местах: `NEXT_PUBLIC_SITE_URL`,
  Site URL в Supabase, адрес вебхука Telegram.

## Supabase

- [ ] Миграции применены к облачному проекту (`npx supabase db push --remote`);
  `seed.sql` в облако **не** применяется.
- [ ] Authentication → URL Configuration: Site URL и Redirect URL
  `<сайт>/auth/confirm`. Интеграция Supabase ↔ Vercel отключена (она сама
  перезаписывает Site URL).
- [ ] Email Templates: **Confirm signup** и **Reset password** вставлены из
  `supabase/templates/`.
- [ ] SMTP настроен, отправитель — «Meder».

## Telegram

- [ ] Вебхук зарегистрирован: `node --env-file=.env.local scripts/telegram-set-webhook.mjs`.
- [ ] Привязка из кабинета работает, тестовое сообщение приходит.

## Безопасность

- [ ] Токен бота, секрет вебхука и secret-ключ Supabase перевыпущены, если
  когда-либо попадали в чат, скриншот или репозиторий.
- [ ] В репозитории нет `.env.local` и ключей (`git log -p -S"service_role"` не
  находит значений).
- [ ] Роль `anon` не имеет прав на таблицы (`npm run db:test`).

## Проверка с телефона (режим инкогнито)

1. Создать карточку в облаке и напечатать QR (или показать с экрана).
2. Отсканировать **другим** телефоном, не вошедшим в кабинет.
3. Убедиться: видно имя, главное, «что делать», кнопка «Позвонить».
4. Нажать «Отправить моё местоположение», разрешить доступ: в Telegram пришла точка.
5. Ввести неверный ПИН, затем верный: открылись метки и все контакты.
6. В кабинете в журнале видно открытие, а у владельца пришло сообщение в Telegram.
7. Переключить язык RU / KK / EN, проверить ширину 360 px (нет горизонтальной прокрутки).
8. Перевыпустить QR: старая наклейка даёт «Карточка не найдена».

## Документы и пользователи

- [ ] README: актуальный раздел «Что реализовано / что запланировано».
- [ ] `docs/research/`: интервью с родителями, медиком, охранником (с согласием
  на публикацию).
- [ ] Казахский перевод прочитан носителем языка.
- [ ] Lean Canvas и Executive Summary заполнены командой (поля в `[...]`).
