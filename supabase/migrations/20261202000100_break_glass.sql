-- Meder: экстренный доступ медика (Break-Glass) вместо обязательного ПИН-кода.
--
-- break_glass — медик открывает медицинские данные кнопкой с подтверждением,
--               без кода; владелец сразу получает срочное уведомление,
--               открытие пишется в журнал с уровнем 'emergency'.
-- pin         — прежнее поведение: данные только по ПИН-коду.
--
-- Существующие карточки остаются в режиме 'pin', чтобы ничьи данные не стали
-- доступнее без явного решения владельца. Новые карточки — 'break_glass'.

create type public.medic_access_mode as enum ('break_glass', 'pin');

alter table public.cards
  add column medic_access public.medic_access_mode not null default 'pin';

alter table public.cards
  alter column medic_access set default 'break_glass';

comment on column public.cards.medic_access is
  'Как медик открывает данные уровня medic: break_glass (кнопка + срочное уведомление) или pin.';

-- Новый уровень в журнале. В этой же миграции значение не используется
-- (ограничение Postgres на ALTER TYPE ... ADD VALUE в транзакции).
alter type public.access_level add value if not exists 'emergency';

grant insert (medic_access) on public.cards to authenticated;
grant update (medic_access) on public.cards to authenticated;

drop trigger if exists cards_set_updated_at on public.cards;

create trigger cards_set_updated_at
  before update of
    public_code, person_name, birth_year, birth_date, photo_url, photo_path,
    summary, do_list, dont_list, public_fields, pin_hash, medic_access,
    is_active, consent_at
  on public.cards
  for each row execute function public.set_updated_at();
