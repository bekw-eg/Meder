-- Meder: новые функции по умолчанию недоступны вошедшим пользователям.
--
-- В 20261128000200 право EXECUTE на будущие функции отозвано только у public и
-- anon. Supabase по умолчанию выдаёт его и authenticated, поэтому функция из
-- будущей миграции (в том числе security definer) была бы доступна любому
-- зарегистрированному пользователю, пока о ней не забудут явно позаботиться.
-- Теперь EXECUTE выдаётся только явным grant, как в 20261128000200.

alter default privileges in schema public revoke execute on functions from authenticated;
