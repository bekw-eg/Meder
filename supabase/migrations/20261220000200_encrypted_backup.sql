-- Only the database administrator can install or rotate the public recipient.
-- The private key is kept outside the database and the web application.
create schema if not exists meder_backup;
revoke all on schema meder_backup from public, anon, authenticated, service_role;
create table if not exists meder_backup.recipient (
  singleton boolean primary key default true check (singleton),
  key_bytes bytea not null
);
revoke all on meder_backup.recipient from public, anon, authenticated, service_role;

create or replace function meder_backup.encrypted_snapshot() returns bytea
language plpgsql stable security definer set search_path = '' set timezone = 'UTC'
set row_security = off set bytea_output = 'hex' as $$
declare
  recipient_key bytea;
  manifest json;
  source record;
  rows_json json;
  chunks json[] := '{}';
  nextval_state json[] := '{}';
  versions json;
begin
  select key_bytes into strict recipient_key from meder_backup.recipient;
  if not pg_try_advisory_xact_lock(hashtext('meder:backup')) then
    raise exception 'Backup already running';
  end if;
  -- These are the applied statements, including policy and grant definitions.
  -- Supabase manages built-in database roles. Exclude Vault and operational state.
  select json_agg(json_build_object('version',version,'name',name,'statements',statements) order by version)
    into versions from supabase_migrations.schema_migrations;
  if versions is null or exists(select from supabase_migrations.schema_migrations
      where coalesce(cardinality(statements),0)=0) then
    raise exception 'Missing migration history';
  end if;
  for source in
    select n.nspname as ns,c.relname as tab,
      (select json_agg(a.attname order by a.attnum) from pg_attribute a
       where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped and a.attgenerated='') as cols
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where c.relkind in ('r','p') and not c.relispartition
      and n.nspname in ('public','auth','storage')
      and (n.nspname,c.relname) not in (('auth','schema_migrations'),('storage','migrations'))
    order by n.nspname,c.relname
  loop
    execute format('select coalesce(json_agg(t),''[]''::json) from %I.%I t',source.ns,source.tab) into rows_json;
    -- Keep row JSON as a string so a restore tool cannot round bigint values.
    chunks := array_append(chunks,json_build_object('schema',source.ns,'table',source.tab,
      'columns',source.cols,'count',json_array_length(rows_json),'data',rows_json::text));
  end loop;
  for source in
    select schemaname as ns, sequencename as seq from pg_sequences
    where schemaname in ('public','auth','storage') order by 1,2
  loop
    execute format('select json_build_object(''schema'',%L,''sequence'',%L,
      ''value'',last_value::text,''called'',is_called) from %I.%I',source.ns,source.seq,source.ns,source.seq) into rows_json;
    nextval_state := array_append(nextval_state,rows_json);
  end loop;
  manifest := json_build_object('format','meder-v1','timestamp',transaction_timestamp(),
    'postgres',current_setting('server_version_num'),'migrations',versions,'tables',chunks,'sequences',nextval_state);
  return extensions.pgp_pub_encrypt_bytea(convert_to(manifest::text,'UTF8'),recipient_key,
    'cipher-algo=aes256,compress-algo=1,compress-level=6,disable-mdc=0');
end;
$$;
revoke all on function meder_backup.encrypted_snapshot() from public, anon, authenticated, service_role;

-- No caller-supplied key, table names or SQL. PostgREST receives ciphertext only.
create or replace function public.encrypted_backup() returns text
language sql stable security definer set search_path = '' as $$
  select replace(encode(meder_backup.encrypted_snapshot(),'base64'), E'\n','');
$$;
revoke all on function public.encrypted_backup() from public, anon, authenticated;
grant execute on function public.encrypted_backup() to service_role;
