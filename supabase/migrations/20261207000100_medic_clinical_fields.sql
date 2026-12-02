-- Meder: клинические поля для медика (вес, постоянные лекарства, экстренный препарат с собой).
--
-- Все три поля показываются ТОЛЬКО на уровне доступа medic (после Break-Glass или ПИН)
-- и никогда не отдаются на публичный экран карточки.

alter table public.cards
  add column weight_kg numeric(4,1) null
    check (weight_kg is null or (weight_kg >= 1 and weight_kg <= 250)),
  add column medications text not null default ''
    check (char_length(medications) <= 500),
  add column rescue_meds text not null default ''
    check (char_length(rescue_meds) <= 300);

comment on column public.cards.weight_kg is
  'Вес в килограммах для расчёта дозировок медиком (1..250 кг, опционально).';
comment on column public.cards.medications is
  'Постоянно принимаемые лекарства и дозировки (только уровень medic).';
comment on column public.cards.rescue_meds is
  'Экстренный препарат с собой и где он лежит (только уровень medic).';

grant insert (weight_kg, medications, rescue_meds) on public.cards to authenticated;
grant update (weight_kg, medications, rescue_meds) on public.cards to authenticated;

drop trigger if exists cards_set_updated_at on public.cards;

create trigger cards_set_updated_at
  before update of
    public_code, person_name, birth_year, birth_date, photo_url, photo_path,
    summary, do_list, dont_list, public_fields, pin_hash, medic_access,
    seizure_timer_minutes, communicator, weight_kg, medications, rescue_meds,
    is_active, consent_at
  on public.cards
  for each row execute function public.set_updated_at();
