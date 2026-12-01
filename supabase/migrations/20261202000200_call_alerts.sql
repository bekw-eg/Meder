-- Meder: отметки о звонках со страницы карточки.
-- Сканирующий нажал «Позвонить» главному контакту или 103/112 — сервер
-- отмечает это в его открытии (scan_log) и шлёт владельцу срочное
-- уведомление. Одна отметка каждого вида на одно открытие: повторные нажатия
-- не плодят тревоги. Пишет только сервер (service_role), владелец читает.

alter table public.scan_log
  add column contact_called_at timestamptz,
  add column emergency_called_at timestamptz;

comment on column public.scan_log.contact_called_at is
  'Когда сканирующий нажал «Позвонить» главному контакту (первое нажатие).';
comment on column public.scan_log.emergency_called_at is
  'Когда сканирующий нажал вызов 103 или 112 (первое нажатие).';
