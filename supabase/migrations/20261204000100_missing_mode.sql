-- Meder: режим «Пропал».
--
-- Владелец отмечает, что человек потерялся. Пока missing_since не null:
-- карточка показывает сканирующему крупный призыв остаться рядом, позвонить
-- и отправить геопозицию, а каждое открытие приходит владельцу и получателям
-- срочным (со звуком) уведомлением. «Нашёлся» — missing_since = null.

alter table public.cards
  add column missing_since timestamptz;

comment on column public.cards.missing_since is
  'Когда владелец включил режим «Пропал»; null — режим выключен.';

-- Служебное поле: не трогает updated_at (триггер перечисляет колонки явно).
grant update (missing_since) on public.cards to authenticated;
