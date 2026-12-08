# Резервные копии и восстановление

## Что копируется

| Что | Как | Где | Срок |
| --- | --- | --- | --- |
| База: роли, схема, данные (включая `auth.users`) | `.github/workflows/db-backup.yml`, ежедневно в 02:17 по Астане | артефакт GitHub Actions `meder-db-backup`, зашифрован AES-256 | 30 дней |
| Фото карточек (Storage, бакет `card-photos`) | **не копируется автоматически** | — | — |

Шифрование обязательно: артефакты публичного репозитория может скачать любой
вошедший пользователь GitHub. Без `BACKUP_PASSPHRASE` запуск падает и ничего не
выкладывает.

## Настройка (один раз)

1. Supabase → Project Settings → Database → Connection string → **Session pooler**.
   Скопировать строку и подставить пароль базы.
2. Сгенерировать пароль шифрования:
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
   Сохранить его в менеджере паролей команды. Без него копию не открыть.
3. GitHub → Settings → Secrets and variables → Actions: `SUPABASE_DB_URL`,
   `BACKUP_PASSPHRASE`, по желанию `BACKUP_HEALTHCHECK_URL` (проверка с периодом сутки).
4. Actions → «DB backup» → Run workflow. Запуск должен стать зелёным, в нём
   появится артефакт `meder-db-backup`.

## Восстановление (проверить хотя бы раз до пилота)

Восстанавливать **в отдельный пустой проект** Supabase, не в боевой.

```bash
# 1. Скачать артефакт из запуска «DB backup» и расшифровать
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass env:BACKUP_PASSPHRASE \
  -in meder-db-<время>.tar.gz.enc | tar -xzf -

# 2. Залить в пустой проект (строка подключения нового проекта)
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql \
  --dbname "<строка подключения нового проекта>"
```

Затем проверить: вход демо-владельцем, карточки и журнал на месте, публичная
карточка открывается по старому коду. Записать дату, время восстановления и
результат в `docs/release-checklist.md`.

## Фото (Storage)

Автоматической копии фото нет. Варианты:

- вручную перед важными событиями: Supabase → Storage → `card-photos` → скачать;
- перейти на тариф Supabase с ежедневными бэкапами и PITR;
- если фото потеряны, карточки работают без них: владелец загружает фото заново.

## Миграции без отката

Миграции Supabase не имеют обратных скриптов. Перед `npx supabase db push`
на боевой проект запустить «DB backup» вручную и дождаться зелёного запуска:
это и есть точка отката.
