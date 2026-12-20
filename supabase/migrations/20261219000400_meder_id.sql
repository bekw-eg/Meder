-- Meder ID. One namespace for the original QR, bracelet and owner-created
-- accessories. Existing URLs stay unchanged, including on pre-migration cards.
create table public.card_carriers (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  kind text not null check (kind in ('main','bracelet','extra')),
  label text check (char_length(btrim(label)) between 1 and 40 and label !~ '[[:cntrl:]]'),
  code text not null unique default replace(gen_random_uuid()::text,'-','')
    check (code ~ '^[A-Za-z0-9_-]{12,64}$'),
  enabled boolean not null default true,
  revision uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'extra') = (label is not null))
);
create unique index carrier_system on public.card_carriers(card_id,kind) where kind <> 'extra';
create unique index carrier_names on public.card_carriers(card_id,lower(label)) where kind = 'extra';
create index carrier_card on public.card_carriers(card_id);
alter table public.card_carriers enable row level security;
revoke all on public.card_carriers from public, anon, authenticated;
grant select on public.card_carriers to authenticated;
grant select, insert, update, delete on public.card_carriers to service_role;
create policy carriers_owner on public.card_carriers for select to authenticated using (
  exists(select 1 from public.cards c where c.id = card_id and c.owner_id = auth.uid())
);

-- Do not let a retired URL be re-registered, even through a direct change to
-- cards.public_code. No account or carrier identifiers in this reservation.
create table public.issued_code_hashes (digest bytea primary key);
alter table public.issued_code_hashes enable row level security;
revoke all on public.issued_code_hashes from public, anon, authenticated;
create function public.reserve_carrier_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or old.code is distinct from new.code then
    insert into public.issued_code_hashes values (sha256(convert_to(new.code,'UTF8')));
  end if;
  return null;
end;
$$;
revoke execute on function public.reserve_carrier_code() from public, anon, authenticated;
create trigger reserve_carrier_code after insert or update of code on public.card_carriers
  for each row execute function public.reserve_carrier_code();

insert into public.card_carriers(card_id, kind, code)
select id, 'main', public_code from public.cards
union all select id, 'bracelet', bracelet_code from public.cards;

create function public.sync_card_carriers() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.card_carriers as slot(card_id,kind,code) values
    (new.id,'main',new.public_code),(new.id,'bracelet',new.bracelet_code)
  on conflict (card_id,kind) where kind <> 'extra' do update
    set code = excluded.code, enabled = true, revision = gen_random_uuid(), updated_at = now()
    where slot.code <> excluded.code;
  return new;
end;
$$;
revoke execute on function public.sync_card_carriers() from public, anon, authenticated;
create trigger sync_card_carriers after insert or update of public_code,bracelet_code on public.cards
  for each row execute function public.sync_card_carriers();

-- Only this owner-scoped function issues extra codes. Callers cannot choose a URL
-- or make a second primary slot. A stale tab cannot change a newer revision.
create function public.manage_carrier(p_card uuid, p_op text, p_id uuid default null,
  p_updated_at timestamptz default null, p_label text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  slot public.card_carriers%rowtype;
  title text := btrim(regexp_replace(p_label, '[[:space:]]+', ' ', 'g'));
begin
  perform 1 from public.cards where id=p_card and owner_id=auth.uid() for update;
  if not found then raise exception 'card not found' using errcode='P0002'; end if;
  if p_op in ('create','rename') and coalesce(char_length(title),0) not between 1 and 40 then
    raise exception 'invalid label' using errcode='22023';
  end if;
  if p_op = 'create' then
    insert into public.card_carriers(card_id,kind,label) values(p_card,'extra',title) returning id into p_id;
    return p_id;
  end if;
  select * into slot from public.card_carriers where id=p_id and card_id=p_card and updated_at=p_updated_at for update;
  if not found then raise exception 'carrier changed' using errcode='P0002'; end if;
  if p_op in ('enable','disable') then
    update public.card_carriers set enabled=(p_op='enable'),revision=gen_random_uuid(),updated_at=now()
      where id=p_id and enabled is distinct from (p_op='enable');
  elsif slot.kind = 'extra' and p_op = 'rename' then
    update public.card_carriers set label=title,updated_at=now() where id=p_id;
  elsif slot.kind = 'extra' and p_op = 'reissue' then
    update public.card_carriers set code=default,revision=gen_random_uuid(),enabled=true,updated_at=now() where id=p_id;
  elsif slot.kind = 'extra' and p_op = 'delete' then
    delete from public.card_carriers where id=p_id;
  else
    raise exception 'unsupported operation' using errcode='22023';
  end if;
  return p_id;
end;
$$;
revoke execute on function public.manage_carrier(uuid,text,uuid,timestamptz,text) from public, anon;
grant execute on function public.manage_carrier(uuid,text,uuid,timestamptz,text) to authenticated;

-- Names are snapshots. An old opening must not be relabelled or removed when
-- a physical object is renamed, replaced or deleted. No secret URLs in the log.
alter table public.scan_log
  add column carrier_id uuid,
  add column carrier_kind text,
  add column carrier_label text,
  add column carrier_revision uuid;
create index scan_carrier_time on public.scan_log(carrier_id,scanned_at desc);

alter table public.rescue_incidents add column carrier_id uuid;
update public.rescue_incidents r set carrier_id=k.id from public.card_carriers k
  where r.card_id=k.card_id and k.kind=case when r.bracelet then 'bracelet' else 'main' end;
alter table public.rescue_incidents alter column carrier_id set not null;

-- Retire only the conversation and pending reminders of this carrier.
create function public.revoke_carrier_rescue() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  with removed as (
    delete from public.rescue_incidents where carrier_id=old.id returning id
  ) delete from public.telegram_outbox where batch_id in (select id from removed);
  return null;
end;
$$;
revoke execute on function public.revoke_carrier_rescue() from public, anon, authenticated;
create trigger revoke_carrier_rescue after update of revision or delete on public.card_carriers
  for each row execute function public.revoke_carrier_rescue();

create or replace function public.rescue_revoke() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not new.is_active or new.owner_id is distinct from old.owner_id then
    with removed as (
      delete from public.rescue_incidents where card_id=new.id returning id
    ) delete from public.telegram_outbox where batch_id in (select id from removed);
  end if;
  return new;
end;
$$;

drop function public.record_card_scan(uuid, public.access_level, text, text, text, text);
create or replace function public.record_card_scan(
  p_card_id uuid,
  p_level public.access_level,
  p_user_agent_short text default null,
  p_via text default null,
  p_session_hash text default null,
  p_rate_key text default null,
  p_carrier_revision uuid default null
)
returns table (scan_id uuid, is_new boolean)
language plpgsql
set search_path = ''
as $$
declare
  slot public.card_carriers%rowtype;
  found_id uuid;
  is_repeat boolean := false;
begin
  select * into slot from public.card_carriers
    where card_id = p_card_id and enabled and
      (revision = p_carrier_revision or (p_carrier_revision is null and kind='main')) for share;
  if slot.id is null then
    return query select null::uuid, false;
    return;
  end if;
  if p_session_hash is not null and p_level in ('public', 'emergency') then
    perform pg_advisory_xact_lock(hashtextextended(
      'scan-session:' || p_card_id::text || ':' || p_level::text || ':' || p_session_hash, 0
    ));

    select id into found_id
    from public.scan_log
    where card_id = p_card_id and carrier_revision = slot.revision and scan_session_hash = p_session_hash
      and access_level = p_level and scanned_at >= now() - interval '30 seconds'
    order by scanned_at desc
    limit 1;

    if found_id is not null then
      return query select found_id, false;
      return;
    end if;
  end if;

  if p_level = 'public' and p_rate_key is not null then
    if public.rate_limit_hit('scan:' || p_card_id::text || ':' || p_rate_key, 12, 600) > 12 then
      return query select null::uuid, false;
      return;
    end if;

    is_repeat := public.rate_limit_hit(
      'scan-seen:' || p_card_id::text || ':' || p_rate_key || ':' || slot.revision::text || ':' || md5(coalesce(p_user_agent_short, '')),
      1, 300
    ) > 1;
  end if;

  insert into public.scan_log (card_id, access_level, user_agent_short, via, scan_session_hash,
    carrier_id, carrier_kind, carrier_label, carrier_revision)
  values (p_card_id, p_level, p_user_agent_short, p_via, p_session_hash, slot.id, slot.kind, slot.label, slot.revision)
  returning id into found_id;
  return query select found_id, not is_repeat;
end;
$$;

revoke execute on function public.record_card_scan(uuid, public.access_level, text, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.record_card_scan(uuid, public.access_level, text, text, text, text, uuid)
  to service_role;


-- Bind Rescue to the exact carrier that authorized the scan, even on one browser.
create or replace function public.rescue_command(p_actor jsonb, p_input jsonb, p_jobs jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare
  family boolean := p_actor ? 'owner';
  side text := case when family then 'family' else 'visitor' end;
  op text := p_input->>'action';
  body text := btrim(p_input->>'text');
  nonce text := p_input->>'key';
  session_id text := p_actor->>'session';
  incident uuid := (p_input->>'id')::uuid;
  cid uuid;
  band boolean;
  slot_id uuid;
  r public.rescue_incidents%rowtype;
  total int;
  last_sent timestamptz;
begin
  if family then
    select i.* into r from public.rescue_incidents i join public.cards c on c.id = i.card_id
      where i.id = incident and c.owner_id = (p_actor->>'owner')::uuid and c.is_active
      for update of i;
    if r.id is null or op not in ('ack','leave','reply','close') then return '{"error":"unavailable"}'; end if;
  else
    select c.id, k.kind='bracelet', k.id into cid, band, slot_id
      from public.cards c join public.scan_log s on s.card_id = c.id
      join public.card_carriers k on k.card_id=c.id and k.code=(p_actor->>'code') and k.enabled
        and (s.carrier_revision = k.revision or (s.carrier_revision is null and k.kind <> 'extra'))
      where s.id = (p_actor->>'scan')::uuid and s.scan_session_hash = session_id
        and s.access_level = 'public' and s.scanned_at > now() - interval '1 hour'
        and c.is_active
        and (k.kind = 'extra' or c.bracelet_lost_since is null or c.bracelet_lost_since > now() - interval '30 minutes'
          or (c.public_code = (p_actor->>'code') and s.via is distinct from 'nfc'))
      for share of c,k;
    if cid is null or op not in ('read','start','reply') then return '{"error":"scan"}'; end if;
    if op = 'start' then
      perform pg_advisory_xact_lock(hashtextextended('rescue:' || cid || session_id, 0));
    end if;
    select * into r from public.rescue_incidents
      where card_id = cid and session_hash = session_id and carrier_id = slot_id and expires_at > now()
      order by started_at desc limit 1 for update;
    if op = 'read' then
      if r.id is null then return '{}'; end if;
      return jsonb_build_object('incident',to_jsonb(r) - 'session_hash' - 'bracelet' - 'card_id' - 'carrier_id');
    end if;
    if op = 'reply' and (r.id is null or r.id <> incident) then return '{"error":"expired"}'; end if;
    if op = 'start' and r.id is not null and not (r.messages @> jsonb_build_array(jsonb_build_object('key',nonce,'side',side))) then
      return '{"error":"exists"}';
    end if;
  end if;

  if r.expires_at <= now() then return '{"error":"expired"}'; end if;
  if op in ('start','reply') and r.messages @> jsonb_build_array(jsonb_build_object('key',nonce,'side',side)) then
    return jsonb_build_object('incident',to_jsonb(r) - 'session_hash' - 'bracelet' - 'card_id' - 'carrier_id');
  end if;
  if r.closed_at is not null then return '{"error":"closed"}'; end if;

  if op in ('start','reply') then
    if coalesce(char_length(body),0) not between 1 and 240 or nonce is null then return '{"error":"invalid"}'; end if;
    select count(*), max((m->>'at')::timestamptz) into total, last_sent
      from jsonb_array_elements(r.messages) m where m->>'side' = side;
    if total >= (case when family then 20 else 5 end) then return '{"error":"limit"}'; end if;
    if not family and last_sent > now() - interval '5 seconds' then return '{"error":"wait"}'; end if;
    if op = 'start' then
      insert into public.rescue_incidents(id,card_id,session_hash,bracelet,carrier_id,geo,notified_count)
        values(incident,cid,session_id,band,slot_id,p_input->'geo',jsonb_array_length(p_jobs)) returning * into r;
      -- The existing outbox verifies recipient membership again before sending.
      insert into public.telegram_outbox(id,batch_id,card_id,chat_id,envelope,next_attempt_at,expires_at)
        select (job->>'id')::uuid,incident,cid,(job->>'chat_id')::bigint,job->>'envelope',
          now() + (n-1) * interval '2 minutes', r.expires_at
        from jsonb_array_elements(p_jobs) with ordinality as entries(job,n);
    end if;
    r.messages := r.messages || jsonb_build_object('side',side,'text',body,'key',nonce,'at',now());
  end if;

  if family then
    if op = 'close' then r.closed_at := now();
    else r.acknowledged_at := coalesce(r.acknowledged_at,now()); end if;
    if op = 'leave' then r.leaving_at := coalesce(r.leaving_at,now()); end if;
    delete from public.telegram_outbox where batch_id = r.id;
  end if;
  update public.rescue_incidents set messages = r.messages, acknowledged_at = r.acknowledged_at,
    leaving_at = r.leaving_at, closed_at = r.closed_at where id = r.id;
  return jsonb_build_object('incident',to_jsonb(r) - 'session_hash' - 'bracelet' - 'card_id' - 'carrier_id');
end;
$$;
