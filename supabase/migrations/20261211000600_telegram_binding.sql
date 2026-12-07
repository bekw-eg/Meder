create function public.redeem_telegram_link(p_code text, p_chat_id bigint)
returns table (outcome text, label text)
language plpgsql
set search_path = ''
as $$
declare
  link public.telegram_link_codes%rowtype;
  existing_chat bigint;
begin
  -- Привязка редкая. Один замок одновременно защищает чат, профиль и лимит получателей.
  perform pg_advisory_xact_lock(hashtextextended('telegram-binding', 0));

  select * into link from public.telegram_link_codes
  where code = p_code and used_at is null and expires_at > now()
  for update;
  if not found then
    return query select 'invalid'::text, null::text;
    return;
  end if;

  if link.recipient_label is null then
    select telegram_chat_id into existing_chat from public.profiles
    where id = link.owner_id for update;

    if (existing_chat is not null and existing_chat <> p_chat_id)
      or exists (select 1 from public.profiles where telegram_chat_id = p_chat_id and id <> link.owner_id) then
      return query select 'conflict'::text, null::text;
      return;
    end if;
    update public.profiles set telegram_chat_id = p_chat_id where id = link.owner_id;
  else
    if not exists (select 1 from public.telegram_recipients where owner_id = link.owner_id and chat_id = p_chat_id)
      and (select count(*) from public.telegram_recipients where owner_id = link.owner_id) >= 5 then
      return query select 'full'::text, null::text;
      return;
    end if;

    insert into public.telegram_recipients (owner_id, chat_id, label)
    values (link.owner_id, p_chat_id, link.recipient_label)
    on conflict (owner_id, chat_id) do update set label = excluded.label;
  end if;

  update public.telegram_link_codes set used_at = now() where code = p_code;
  return query select 'linked'::text, link.recipient_label;
end;
$$;

create function public.stop_telegram_chat(p_chat_id bigint)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  removed_owner boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended('telegram-binding', 0));
  update public.profiles set telegram_chat_id = null where telegram_chat_id = p_chat_id;
  removed_owner := found;
  delete from public.telegram_recipients where chat_id = p_chat_id;
  return removed_owner or found;
end;
$$;

revoke execute on function public.redeem_telegram_link(text, bigint) from public, anon, authenticated;
revoke execute on function public.stop_telegram_chat(bigint) from public, anon, authenticated;
grant execute on function public.redeem_telegram_link(text, bigint) to service_role;
grant execute on function public.stop_telegram_chat(bigint) to service_role;
