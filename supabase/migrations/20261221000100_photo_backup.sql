-- Collect the private object inventory under the same MVCC snapshot as the
-- encrypted tables. The service can already read these objects and cannot
-- choose a different bucket, recipient or SQL statement.
create or replace function public.encrypted_backup_bundle() returns json
language sql stable security definer set search_path = '' set timezone = 'UTC' as $$
  select json_build_object(
    'database', public.encrypted_backup(),
    'recipient', encode(r.key_bytes, 'base64'),
    'timestamp', transaction_timestamp(),
    'private', exists (select from storage.buckets where id = 'card-photos' and public is false),
    'missing', exists (
      select from public.cards c where c.photo_path is not null and not exists (
        select from storage.objects o where o.bucket_id = 'card-photos' and o.name = c.photo_path
      )
    ),
    'photos', coalesce((
      select json_agg(json_build_object('name', o.name, 'version', o.version,
        'size', o.metadata->'size', 'mime', o.metadata->>'mimetype', 'etag', o.metadata->>'eTag')
        order by o.name collate "C")
      from storage.objects o where o.bucket_id = 'card-photos'
    ), '[]'::json)
  )
  from meder_backup.recipient r;
$$;
revoke all on function public.encrypted_backup_bundle() from public, anon, authenticated;
grant execute on function public.encrypted_backup_bundle() to service_role;
