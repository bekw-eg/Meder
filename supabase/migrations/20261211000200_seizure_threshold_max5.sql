-- Meder: порог таймера приступа не больше 5 минут.
--
-- Приступ дольше 5 минут считается неотложным состоянием: скорую нужно
-- вызывать уже тогда. Раньше владелец мог выбрать порог до 10 минут (в базе —
-- до 30), и сканирующему показывалось «вызывайте 103 после 10 мин».
-- Существующие пороги больше 5 минут понижаем до 5.

update public.cards
set seizure_timer_minutes = 5
where seizure_timer_minutes > 5;

alter table public.cards
  drop constraint cards_seizure_timer_minutes_check,
  add constraint cards_seizure_timer_minutes_check
    check (seizure_timer_minutes is null or seizure_timer_minutes between 1 and 5);
