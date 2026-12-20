-- A single short-lived conversation per card, access code and browser session.
-- Only server code can write. The owner can read the public projection under RLS.
create table public.rescue_incidents (
  id uuid primary key,
  card_id uuid not null references public.cards(id) on delete cascade,
  session_hash text not null,
  bracelet boolean not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 minutes',
  acknowledged_at timestamptz,
  leaving_at timestamptz,
  closed_at timestamptz,
  notified_count integer not null default 0,
  geo jsonb,
  messages jsonb not null default '[]' check (jsonb_array_length(messages) <= 25),
  check (leaving_at is null or acknowledged_at is not null)
);
create index rescue_visitor on public.rescue_incidents(card_id,session_hash,bracelet,expires_at);
create index rescue_expiry on public.rescue_incidents(expires_at);
alter table public.rescue_incidents enable row level security;
revoke all on public.rescue_incidents from public, anon, authenticated;
grant select, insert, update, delete on public.rescue_incidents to service_role;
grant select (id,card_id,started_at,expires_at,acknowledged_at,leaving_at,closed_at,notified_count,geo,messages)
  on public.rescue_incidents to authenticated;
create policy rescue_owner_read on public.rescue_incidents for select to authenticated using (
  expires_at > now() and exists (select 1 from public.cards c where c.id = card_id and c.owner_id = auth.uid())
);

-- Owner's own Telegram chat is always first. Additional recipients are ordered
-- by the most recent explicit promotion, then by their original invitation date.
alter table public.telegram_recipients add column rescue_priority timestamptz;
grant select (rescue_priority) on public.telegram_recipients to authenticated;

-- Never transfer conversations to a new code. Retract pending deliveries too.
create function public.rescue_revoke() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  with removed as (
    delete from public.rescue_incidents
    where card_id = new.id and (
      not new.is_active or new.owner_id is distinct from old.owner_id
      or (bracelet and new.bracelet_code is distinct from old.bracelet_code)
      or (not bracelet and new.public_code is distinct from old.public_code)
    ) returning id
  )
  delete from public.telegram_outbox where batch_id in (select id from removed);
  return new;
end;
$$;
revoke all on function public.rescue_revoke() from public, anon, authenticated;
create trigger rescue_revoke after update of is_active, owner_id, public_code, bracelet_code on public.cards
  for each row execute function public.rescue_revoke();

-- p_actor is constructed on the server from verified identity, never from JSON
-- supplied by the client. Only this transaction can advance the state machine.
create function public.rescue_command(p_actor jsonb, p_input jsonb, p_jobs jsonb)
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
    select c.id, c.bracelet_code = (p_actor->>'code') into cid, band
      from public.cards c join public.scan_log s on s.card_id = c.id
      where s.id = (p_actor->>'scan')::uuid and s.scan_session_hash = session_id
        and s.access_level = 'public' and s.scanned_at > now() - interval '1 hour'
        and c.is_active and (p_actor->>'code') in (c.public_code,c.bracelet_code)
        and (c.bracelet_lost_since is null or c.bracelet_lost_since > now() - interval '30 minutes'
          or (c.public_code = (p_actor->>'code') and s.via is distinct from 'nfc'))
      for share of c;
    if cid is null or op not in ('read','start','reply') then return '{"error":"scan"}'; end if;
    if op = 'start' then
      perform pg_advisory_xact_lock(hashtextextended('rescue:' || cid || session_id, 0));
    end if;
    select * into r from public.rescue_incidents
      where card_id = cid and session_hash = session_id and bracelet = band and expires_at > now()
      order by started_at desc limit 1 for update;
    if op = 'read' then
      if r.id is null then return '{}'; end if;
      return jsonb_build_object('incident',to_jsonb(r) - 'session_hash' - 'bracelet' - 'card_id');
    end if;
    if op = 'reply' and (r.id is null or r.id <> incident) then return '{"error":"expired"}'; end if;
    if op = 'start' and r.id is not null and not (r.messages @> jsonb_build_array(jsonb_build_object('key',nonce,'side',side))) then
      return '{"error":"exists"}';
    end if;
  end if;

  if r.expires_at <= now() then return '{"error":"expired"}'; end if;
  if op in ('start','reply') and r.messages @> jsonb_build_array(jsonb_build_object('key',nonce,'side',side)) then
    return jsonb_build_object('incident',to_jsonb(r) - 'session_hash' - 'bracelet' - 'card_id');
  end if;
  if r.closed_at is not null then return '{"error":"closed"}'; end if;

  if op in ('start','reply') then
    if coalesce(char_length(body),0) not between 1 and 240 or nonce is null then return '{"error":"invalid"}'; end if;
    select count(*), max((m->>'at')::timestamptz) into total, last_sent
      from jsonb_array_elements(r.messages) m where m->>'side' = side;
    if total >= (case when family then 20 else 5 end) then return '{"error":"limit"}'; end if;
    if not family and last_sent > now() - interval '5 seconds' then return '{"error":"wait"}'; end if;
    if op = 'start' then
      insert into public.rescue_incidents(id,card_id,session_hash,bracelet,geo,notified_count)
        values(incident,cid,session_id,band,p_input->'geo',jsonb_array_length(p_jobs)) returning * into r;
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
  return jsonb_build_object('incident',to_jsonb(r) - 'session_hash' - 'bracelet' - 'card_id');
end;
$$;
revoke execute on function public.rescue_command(jsonb,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.rescue_command(jsonb,jsonb,jsonb) to service_role;

select cron.schedule('meder-expire-rescue','*/5 * * * *',
  $job$delete from public.rescue_incidents where expires_at <= now()$job$);
