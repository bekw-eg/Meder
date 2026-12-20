-- Meder Family. No policies are added to cards or its child tables.
-- A pending invitation is bound to a verified email. On acceptance it is
-- permanently bound to an account id, even if that address changes hands.
create type public.family_role as enum ('viewer', 'editor', 'sitter');

create table public.family_members (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards on delete cascade,
  email text not null check (email = lower(trim(email)) and length(email) between 3 and 254),
  label text not null check (length(trim(label)) between 1 and 40),
  inviter text,
  member_id uuid references auth.users on delete cascade,
  role public.family_role not null,
  hours integer,
  revision uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  -- During invitation: acceptance deadline. After acceptance: access deadline.
  deadline timestamptz default now() + interval '48 hours',
  unique (card_id, email),
  unique (card_id, member_id),
  check ((member_id is null) = (accepted_at is null)),
  check ((member_id is null) = (inviter is not null)),
  check ((deadline is not null) = (member_id is null or role = 'sitter')),
  check (case when role = 'sitter' then hours is not null and hours in (1,4,8,24,72,168) else hours is null end)
);
create index family_target on public.family_members(email) where member_id is null;
create index family_account on public.family_members(member_id);
create index family_expiry on public.family_members(deadline) where deadline is not null;

create table public.family_events (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards on delete cascade,
  label text not null,
  role public.family_role not null,
  kind text not null check (kind in ('invite','accept','decline','change','revoke','leave','expire','edit')),
  happened_at timestamptz not null default clock_timestamp()
);
create index family_history on public.family_events(card_id, happened_at desc);

create table public.family_reviews (
  card_id uuid primary key references public.cards on delete cascade,
  days integer not null check (days in (7,30,90,180,365)),
  due_at timestamptz not null,
  telegram boolean not null default false,
  queued_id uuid
);
create index family_due on public.family_reviews(due_at) where telegram and queued_id is null;

alter table public.family_members enable row level security;
alter table public.family_events enable row level security;
alter table public.family_reviews enable row level security;
revoke all on public.family_members, public.family_events, public.family_reviews from public, anon, authenticated;
grant select, insert, update, delete on public.family_members, public.family_events, public.family_reviews to service_role;
grant select on public.family_members, public.family_events, public.family_reviews to authenticated;
create policy owner_family on public.family_members for select to authenticated using
  (exists (select 1 from public.cards where id = card_id and owner_id = (select auth.uid())));
create policy owner_events on public.family_events for select to authenticated using
  (exists (select 1 from public.cards where id = card_id and owner_id = (select auth.uid())));
create policy owner_reviews on public.family_reviews for select to authenticated using
  (exists (select 1 from public.cards where id = card_id and owner_id = (select auth.uid())));

-- Cleanup is for retention only. Access checks always use the actual deadline.
create function public.expire_family(p_card uuid default null) returns void
language sql set search_path = '' as $$
  with removed as (
    delete from public.family_members where deadline <= now() and (p_card is null or card_id = p_card)
    returning *
  )
  insert into public.family_events(card_id,label,role,kind,happened_at)
    select card_id,label,role,'expire',deadline from removed;
$$;
select cron.schedule('meder-family-retention','*/10 * * * *',
  $$ select public.expire_family(); delete from public.family_events where happened_at < now() - interval '90 days'; $$);

-- All RPCs below are private to the server. Only the invitation functions
-- need to read auth.users. Never use a client-supplied account identifier.
create function public.invite_family(p_actor uuid, p_card uuid, p_email text, p_label text,
  p_role public.family_role, p_hours integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  sender text;
  target text := lower(trim(p_email));
  invitation uuid;
begin
  perform 1 from public.cards where id = p_card and owner_id = p_actor for update;
  if not found then return 'denied'; end if;
  select lower(email) into sender from auth.users where id = p_actor and email_confirmed_at is not null;
  if sender is null then return 'unverified'; end if;
  if sender = target then return 'self'; end if;
  perform public.expire_family(p_card);
  if (select count(*) from public.family_members where card_id = p_card) >= 12 then return 'full'; end if;
  insert into public.family_members(card_id,email,label,inviter,role,hours)
    values (p_card,target,trim(p_label),sender,p_role,nullif(p_hours,0))
    on conflict do nothing returning id into invitation;
  if not found then return 'duplicate'; end if;
  insert into public.family_events(card_id,label,role,kind) values (p_card,trim(p_label),p_role,'invite');
  return invitation::text;
end;
$$;

create function public.manage_family(p_actor uuid, p_id uuid, p_revision uuid, p_action text,
  p_role public.family_role default 'viewer', p_hours integer default 0)
returns text language plpgsql security definer set search_path = '' as $$
declare
  m public.family_members;
  owner uuid;
  stamp timestamptz;
begin
  select c.owner_id into owner from public.cards c join public.family_members f on f.card_id=c.id
    where f.id=p_id for update of c;
  select * into m from public.family_members where id=p_id and revision=p_revision for update;
  stamp := clock_timestamp();
  if not found or m.deadline <= stamp then return 'denied'; end if;
  if p_action in ('accept','decline') then
    if m.member_id is not null or p_actor=owner or not exists (
      select 1 from auth.users where id=p_actor and email_confirmed_at is not null and lower(email)=m.email
    ) then return 'denied'; end if;
    if p_action='accept' then
      if exists (select 1 from public.family_members where card_id=m.card_id and member_id=p_actor)
        then return 'duplicate'; end if;
      update public.family_members set member_id=p_actor, accepted_at=stamp, inviter=null,
        deadline=stamp + make_interval(hours => m.hours), revision=gen_random_uuid() where id=p_id;
    end if;
  elsif p_action='leave' then
    if m.member_id is null or m.member_id is distinct from p_actor then return 'denied'; end if;
  elsif p_action in ('revoke','change') and owner=p_actor then
    if p_action='change' then
      m.role := p_role;
      m.hours := nullif(p_hours,0);
      update public.family_members set role=m.role, hours=m.hours, revision=gen_random_uuid(),
        deadline=case when member_id is null then deadline else stamp + make_interval(hours => m.hours) end
        where id=p_id;
    end if;
  else return 'denied';
  end if;
  if p_action in ('decline','leave','revoke') then delete from public.family_members where id=p_id; end if;
  insert into public.family_events(card_id,label,role,kind) values (m.card_id,m.label,m.role,p_action);
  return 'ok';
end;
$$;

-- Same optimistic lock as save_card. The allowlist excludes photos, access
-- policy, PIN, carrier codes, availability, ownership and notification state.
create function public.edit_family_card(p_actor uuid, p_id uuid, p_revision uuid, p_version timestamptz,
  p_values jsonb, p_flags jsonb, p_contacts jsonb)
returns text language plpgsql set search_path = '' as $$
declare
  m public.family_members;
  v public.cards := jsonb_populate_record(null::public.cards, p_values);
begin
  perform 1 from public.cards c join public.family_members f on f.card_id=c.id
    where f.id=p_id and f.member_id=p_actor for update of c;
  select * into m from public.family_members where id=p_id and member_id=p_actor
    and role='editor' and revision=p_revision for update;
  if not found or m.deadline <= clock_timestamp() then return 'denied'; end if;
  update public.cards set person_name=v.person_name, birth_year=v.birth_year, birth_date=v.birth_date,
    summary=v.summary, do_list=v.do_list, dont_list=v.dont_list, weight_kg=v.weight_kg,
    medications=v.medications, rescue_meds=v.rescue_meds, communicator=v.communicator,
    seizure_timer_minutes=v.seizure_timer_minutes, consent_at=clock_timestamp()
  where id=m.card_id and updated_at=p_version;
  if not found then return 'conflict'; end if;
  delete from public.medical_flags where card_id=m.card_id;
  delete from public.contacts where card_id=m.card_id;
  insert into public.medical_flags(card_id,type,note,visible_level,position)
    select m.card_id,(f->>'type')::public.medical_flag_type,coalesce(f->>'note',''),
      (f->>'visible_level')::public.visibility_level,ord-1
    from jsonb_array_elements(p_flags) with ordinality as t(f,ord);
  insert into public.contacts(card_id,name,relation,phone,priority)
    select m.card_id,c->>'name',coalesce(c->>'relation',''),c->>'phone',ord-1
    from jsonb_array_elements(p_contacts) with ordinality as t(c,ord);
  insert into public.family_events(card_id,label,role,kind) values (m.card_id,m.label,m.role,'edit');
  return 'ok';
end;
$$;

-- Changing the Telegram preference must not postpone a due check.
create function public.set_family_review(p_actor uuid, p_card uuid, p_days integer, p_telegram boolean)
returns text language plpgsql set search_path = '' as $$
begin
  perform 1 from public.cards where id=p_card and owner_id=p_actor for update;
  if not found then return 'denied'; end if;
  if p_days=0 then
    delete from public.family_reviews where card_id=p_card;
  else
    if p_telegram and not exists (select 1 from public.profiles where id=p_actor and telegram_chat_id is not null)
      then return 'unlinked'; end if;
    insert into public.family_reviews as r(card_id,days,due_at,telegram)
      values(p_card,p_days,now()+make_interval(days => p_days),p_telegram)
    on conflict (card_id) do update set days=p_days, telegram=p_telegram,
      due_at=case when r.days=p_days then r.due_at else excluded.due_at end,
      queued_id=case when r.days=p_days and p_telegram then r.queued_id end;
  end if;
  return 'ok';
end;
$$;

create function public.family_checked() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.completed_at is not null and (tg_op='INSERT' or new.completed_at is distinct from old.completed_at) then
    update public.family_reviews set due_at=new.completed_at + make_interval(days => days), queued_id=null
      where card_id=new.card_id;
  end if;
  return new;
end;
$$;
create trigger family_checked after insert or update of completed_at on public.card_checks
  for each row execute function public.family_checked();

-- A cascade can originate from Auth account deletion or an owner deleting
-- a card. Neither caller is allowed direct access to the delivery queue.
create function public.cancel_family_job() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.queued_id is not null and (tg_op='DELETE' or new.queued_id is distinct from old.queued_id) then
    delete from public.telegram_outbox where id=old.queued_id and card_id=old.card_id;
  end if;
  return null;
end;
$$;
create trigger cancel_family_job after delete or update on public.family_reviews
  for each row execute function public.cancel_family_job();

create function public.due_family_reviews()
returns table (card_id uuid, due_at timestamptz, chat_id bigint, locale text)
language sql set search_path = '' as $$
  select r.card_id,r.due_at,p.telegram_chat_id,p.notification_locale
    from public.family_reviews r join public.cards c on c.id=r.card_id join public.profiles p on p.id=c.owner_id
    where c.is_active and r.due_at<=now() and r.telegram and r.queued_id is null and p.telegram_chat_id is not null
    order by r.due_at limit 12;
$$;

-- Consume the due occurrence and insert the encrypted job in one transaction.
create function public.queue_family_review(p_card uuid, p_due timestamptz, p_chat bigint, p_id uuid, p_envelope text)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.family_reviews r set queued_id=p_id
  from public.cards c join public.profiles p on p.id=c.owner_id
  where r.card_id=p_card and c.id=r.card_id and c.is_active and p.telegram_chat_id=p_chat
    and r.due_at=p_due and r.due_at<=now() and r.telegram and r.queued_id is null;
  if not found then return false; end if;
  insert into public.telegram_outbox(id,batch_id,card_id,chat_id,envelope)
    values(p_id,p_id,p_card,p_chat,p_envelope);
  return true;
end;
$$;

-- Do not transfer invitations or reminders to another owner.
create function public.clear_family() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.family_members where card_id=old.id;
  delete from public.family_events where card_id=old.id;
  delete from public.family_reviews where card_id=old.id;
  return null;
end;
$$;
create trigger clear_family after update of owner_id on public.cards
  for each row when (old.owner_id is distinct from new.owner_id) execute function public.clear_family();

revoke execute on function public.expire_family, public.invite_family, public.manage_family, public.edit_family_card,
  public.family_checked, public.cancel_family_job, public.clear_family, public.set_family_review,
  public.due_family_reviews, public.queue_family_review from public, anon, authenticated;
grant execute on function public.invite_family, public.manage_family, public.edit_family_card,
  public.set_family_review, public.due_family_reviews, public.queue_family_review to service_role;
