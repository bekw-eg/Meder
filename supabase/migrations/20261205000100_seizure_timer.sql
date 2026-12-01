-- Meder: таймер приступа.
--
-- cards.seizure_timer_minutes — владелец включил кнопку «Начался приступ»
-- на карточке и задал порог (через сколько минут звать 103); null — выключено.
-- Кнопка видна всем по QR, поэтому включается только явно.
--
-- scan_log — отметки таймера в открытии карточки (пишет только сервер,
-- по одной на открытие): начало, превышение порога, длительность.

alter table public.cards
  add column seizure_timer_minutes smallint
    check (seizure_timer_minutes is null or seizure_timer_minutes between 1 and 30);

comment on column public.cards.seizure_timer_minutes is
  'Порог таймера приступа в минутах; null — таймер на карточке не показывается.';

alter table public.scan_log
  add column seizure_started_at timestamptz,
  add column seizure_overdue_at timestamptz,
  add column seizure_duration_s integer
    check (seizure_duration_s is null or seizure_duration_s between 0 and 7200);

comment on column public.scan_log.seizure_started_at is 'Сканирующий нажал «Начался приступ».';
comment on column public.scan_log.seizure_overdue_at is 'Таймер превысил порог владельца.';
comment on column public.scan_log.seizure_duration_s is 'Длительность по кнопке «Приступ закончился», секунды.';

grant insert (seizure_timer_minutes) on public.cards to authenticated;
grant update (seizure_timer_minutes) on public.cards to authenticated;

drop trigger if exists cards_set_updated_at on public.cards;

create trigger cards_set_updated_at
  before update of
    public_code, person_name, birth_year, birth_date, photo_url, photo_path,
    summary, do_list, dont_list, public_fields, pin_hash, medic_access,
    seizure_timer_minutes, is_active, consent_at
  on public.cards
  for each row execute function public.set_updated_at();
