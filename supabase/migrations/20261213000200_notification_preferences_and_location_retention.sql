alter table public.profiles
  add column public_scan_sound boolean not null default false,
  add column notification_locale text not null default 'ru'
    check (notification_locale in ('ru', 'kk', 'en'));

grant update (public_scan_sound, notification_locale) on public.profiles to authenticated;

create index scan_log_location_retention_idx on public.scan_log (scanned_at)
  where lat is not null or lng is not null or accuracy_m is not null;

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'meder-clear-expired-scan-locations',
  '17 * * * *',
  $job$
    update public.scan_log
    set lat = null, lng = null, accuracy_m = null
    where scanned_at < now() - interval '30 days'
      and (lat is not null or lng is not null or accuracy_m is not null)
  $job$
);
