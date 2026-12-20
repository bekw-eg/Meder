-- Only the latest run per card. No contact details, PINs or chat IDs.
create table public.card_checks (
  card_id uuid primary key references public.cards(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  fingerprint text not null,
  started_at timestamptz not null default now(),
  scanned_at timestamptz,
  telegram text not null default 'pending'
    check (telegram in ('pending','sent','missed','received','skipped','failed')),
  completed_at timestamptz,
  check (scanned_at is null or scanned_at >= started_at),
  check (telegram = 'pending' or scanned_at is not null),
  check ((telegram in ('received','skipped')) = (completed_at is not null))
);

alter table public.card_checks enable row level security;
revoke all on public.card_checks from public, anon, authenticated;
grant select on public.card_checks to authenticated;
grant select, insert, update, delete on public.card_checks to service_role;
create policy read_own_check on public.card_checks for select to authenticated
  using (exists (select 1 from public.cards c where c.id = card_id and c.owner_id = auth.uid()));
