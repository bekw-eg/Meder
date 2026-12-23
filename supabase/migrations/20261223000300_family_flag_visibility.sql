-- Кому видны медицинские метки, решает только владелец карточки.
--
-- «Второй родитель» присылал visible_level вместе с меткой, и сервер ему верил:
-- закрытую метку можно было открыть каждому, кто увидит QR. Теперь это поле
-- из запроса не читается. Метка с тем же id и типом сохраняет видимость,
-- заданную владельцем; новая или сменившая тип видна только медику.
--
-- Запрос без id меток (страница из прошлой версии сайта) отклоняется целиком:
-- иначе открытая аллергия молча стала бы закрытой.
create or replace function public.edit_family_card(p_actor uuid, p_id uuid, p_revision uuid, p_version timestamptz,
  p_values jsonb, p_flags jsonb, p_contacts jsonb)
returns text language plpgsql set search_path = '' as $$
declare
  m public.family_members;
  v public.cards := jsonb_populate_record(null::public.cards, p_values);
  shown jsonb;
begin
  perform 1 from public.cards c join public.family_members f on f.card_id=c.id
    where f.id=p_id and f.member_id=p_actor for update of c;
  select * into m from public.family_members where id=p_id and member_id=p_actor
    and role='editor' and revision=p_revision for update;
  if not found or m.deadline <= clock_timestamp() then return 'denied'; end if;
  if exists (select from jsonb_array_elements(p_flags) as t(f) where not f ? 'id') then return 'denied'; end if;
  update public.cards set person_name=v.person_name, birth_year=v.birth_year, birth_date=v.birth_date,
    summary=v.summary, do_list=v.do_list, dont_list=v.dont_list, weight_kg=v.weight_kg,
    medications=v.medications, rescue_meds=v.rescue_meds, communicator=v.communicator,
    seizure_timer_minutes=v.seizure_timer_minutes, consent_at=clock_timestamp()
  where id=m.card_id and updated_at=p_version;
  if not found then return 'conflict'; end if;
  select jsonb_object_agg(id,type) into shown from public.medical_flags
    where card_id=m.card_id and visible_level='public';
  delete from public.medical_flags where card_id=m.card_id;
  delete from public.contacts where card_id=m.card_id;
  insert into public.medical_flags(card_id,type,note,visible_level,position)
    select m.card_id,(f->>'type')::public.medical_flag_type,coalesce(f->>'note',''),
      (case when shown->>(f->>'id') = f->>'type' then 'public' else 'medic' end)::public.visibility_level,ord-1
    from jsonb_array_elements(p_flags) with ordinality as t(f,ord);
  insert into public.contacts(card_id,name,relation,phone,priority)
    select m.card_id,c->>'name',coalesce(c->>'relation',''),c->>'phone',ord-1
    from jsonb_array_elements(p_contacts) with ordinality as t(c,ord);
  insert into public.family_events(card_id,label,role,kind) values (m.card_id,m.label,m.role,'edit');
  return 'ok';
end;
$$;
