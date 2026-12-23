-- Meder: новые таблицы и последовательности по умолчанию недоступны вошедшим пользователям.
--
-- 20261128000200 отозвала права на будущие таблицы только у anon. Supabase по
-- умолчанию выдаёт их и authenticated: SELECT, INSERT, UPDATE, DELETE, TRUNCATE.
-- Таблица из будущей миграции без явного revoke была бы открыта любому
-- зарегистрированному пользователю, а TRUNCATE не ограничивает даже RLS.
-- Для функций то же самое закрыто в 20261209000100. Теперь права выдаёт только
-- явный grant. Права на существующие таблицы не меняются.

alter default privileges in schema public revoke all on tables from authenticated;
alter default privileges in schema public revoke all on sequences from authenticated;

-- Счётчики серверных таблиц: пишет только сервер.
revoke all on all sequences in schema public from anon, authenticated;
