-- Meder: коммуникатор с картинками.
--
-- cards.communicator — какие картинки показать на карточке (набор фиксирован,
-- см. src/lib/communicator.ts). Пустой массив — кнопки коммуникатора нет.
-- Личных данных здесь нет: это общие фразы вроде «Больно» или «Домой».

alter table public.cards
  add column communicator text[] not null default '{}'
    check (
      cardinality(communicator) <= 12
      and communicator <@ array[
        'pain', 'drink', 'toilet', 'home', 'parent', 'loud',
        'scared', 'tired', 'yes', 'no', 'wait', 'help'
      ]::text[]
    );

comment on column public.cards.communicator is
  'Картинки коммуникатора на карточке; пусто — коммуникатор выключен.';

grant insert (communicator) on public.cards to authenticated;
grant update (communicator) on public.cards to authenticated;

drop trigger if exists cards_set_updated_at on public.cards;

create trigger cards_set_updated_at
  before update of
    public_code, person_name, birth_year, birth_date, photo_url, photo_path,
    summary, do_list, dont_list, public_fields, pin_hash, medic_access,
    seizure_timer_minutes, communicator, is_active, consent_at
  on public.cards
  for each row execute function public.set_updated_at();
