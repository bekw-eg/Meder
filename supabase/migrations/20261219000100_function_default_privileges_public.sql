-- Meder: новые функции по умолчанию недоступны и через PUBLIC.
--
-- EXECUTE для PUBLIC на новые функции — глобальное умолчание Postgres. Запись
-- `alter default privileges in schema public ...` (20261128000200, 20261209000100)
-- его не снимает, а anon и authenticated получают право через PUBLIC.
-- Снимаем глобально; функции из миграций получают EXECUTE только явным grant.

alter default privileges revoke execute on functions from public;
