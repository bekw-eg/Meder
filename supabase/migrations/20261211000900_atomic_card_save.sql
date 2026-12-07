-- Поля, метки и контакты сохраняются вместе. Ошибка дочерней записи
-- откатывает всю транзакцию, а старая вкладка не затирает новую версию.
create function public.save_card(
  p_values jsonb,
  p_flags jsonb,
  p_contacts jsonb,
  p_card_id uuid default null,
  p_expected_updated_at timestamptz default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner_id uuid := (select auth.uid());
  v_card public.cards := jsonb_populate_record(null::public.cards, p_values);
  v_saved_id uuid;
begin
  if p_card_id is null then
    insert into public.cards (
      owner_id, public_code, person_name, birth_year, birth_date, photo_path,
      summary, do_list, dont_list, public_fields, medic_access, pin_hash,
      seizure_timer_minutes, communicator, weight_kg, medications, rescue_meds, consent_at
    ) values (
      v_owner_id, v_card.public_code, v_card.person_name, v_card.birth_year, v_card.birth_date, v_card.photo_path,
      v_card.summary, v_card.do_list, v_card.dont_list, v_card.public_fields, v_card.medic_access, v_card.pin_hash,
      v_card.seizure_timer_minutes, v_card.communicator, v_card.weight_kg, v_card.medications, v_card.rescue_meds,
      v_card.consent_at
    ) returning id into v_saved_id;
  else
    update public.cards as card
    set person_name = v_card.person_name,
        birth_year = v_card.birth_year,
        birth_date = v_card.birth_date,
        photo_path = v_card.photo_path,
        summary = v_card.summary,
        do_list = v_card.do_list,
        dont_list = v_card.dont_list,
        public_fields = v_card.public_fields,
        medic_access = v_card.medic_access,
        pin_hash = coalesce(v_card.pin_hash, card.pin_hash),
        seizure_timer_minutes = v_card.seizure_timer_minutes,
        communicator = v_card.communicator,
        weight_kg = v_card.weight_kg,
        medications = v_card.medications,
        rescue_meds = v_card.rescue_meds,
        consent_at = v_card.consent_at
    where card.id = p_card_id and card.owner_id = v_owner_id
      and card.updated_at = p_expected_updated_at
    returning card.id into v_saved_id;

    if not found then
      raise exception 'card version changed or unavailable' using errcode = '40001';
    end if;
  end if;

  if v_card.medic_access = 'pin' and exists (
    select 1 from public.cards where id = v_saved_id and pin_hash is null
  ) then
    raise check_violation using message = 'PIN access requires a PIN';
  end if;

  perform public.replace_card_details(v_saved_id, p_flags, p_contacts);
  return v_saved_id;
end;
$$;

revoke execute on function public.save_card(jsonb, jsonb, jsonb, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.save_card(jsonb, jsonb, jsonb, uuid, timestamptz) to authenticated;
