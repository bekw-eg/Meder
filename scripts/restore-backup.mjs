// Decrypt to stdin. Do not log the SQL stream or run it against production.
import { readFileSync } from "node:fs";
import { ok } from "node:assert/strict";

const mode = process.argv[2] ?? "--check";
ok(["--schema", "--data", "--check"].includes(mode), "Use --check, --schema or --data");
const snapshot = JSON.parse(readFileSync(0, "utf8"));
ok(snapshot.format === "meder-v1" && snapshot.migrations.length > 0, "Unexpected backup format");
const tables = new Set();
for (const t of snapshot.tables) {
  ok(["auth", "public", "storage"].includes(t.schema) && t.columns.length > 0, "Unexpected table");
  const rows = JSON.parse(t.data);
  ok(Array.isArray(rows) && rows.length === t.count, "Row count mismatch");
  tables.add(t.schema + "." + t.table);
}
for (const name of ["auth.users", "public.cards", "public.profiles", "public.card_carriers", "storage.buckets"]) {
  ok(tables.has(name), "Required table missing");
}
for (const m of snapshot.migrations) {
  ok(/^\d+$/.test(m.version) && m.statements.length > 0, "Invalid migration");
}
if (mode === "--check") {
  console.log({ format: snapshot.format, created: snapshot.timestamp, postgres: snapshot.postgres,
    migrations: snapshot.migrations.length, tables: tables.size, sequences: snapshot.sequences.length });
  process.exit(0);
}

function quote(name) {
  ok(/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name), "Unexpected SQL identifier");
  return '"' + name + '"';
}
function json(text) {
  return "convert_from(decode('" + Buffer.from(text).toString("base64") + "','base64'),'UTF8')::json";
}

const sql = console.log;
sql("\\set ON_ERROR_STOP on\n\\set VERBOSITY terse\nbegin;");
if (mode === "--schema") {
  sql("do $$begin if to_regclass('public.cards') is not null then raise exception 'Expected empty Supabase project'; end if; end$$;");
  for (const migration of snapshot.migrations) {
    for (const statement of migration.statements) sql(statement + "\n;");
  }
  sql("create schema if not exists supabase_migrations;");
  sql("create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);");
  sql("insert into supabase_migrations.schema_migrations(version, name, statements) select version, name, statements from json_to_recordset(" +
    json(JSON.stringify(snapshot.migrations)) + ") as m(version text, name text, statements text[]);");
} else {
  sql("do $$begin if exists (select from public.cards) or exists (select from auth.users) then raise exception 'Expected empty target'; end if; end$$;");
  sql("set local session_replication_role = replica;");
  for (const t of snapshot.tables) {
    if (!t.count) continue;
    const table = quote(t.schema) + "." + quote(t.table);
    const columns = t.columns.map(quote).join(", ");
    // The initial schema already creates the private card-photos bucket.
    const conflict = table === '"storage"."buckets"' ? " on conflict (id) do nothing" : "";
    // Storage creates fresh object IDs and versions when the bytes are uploaded.
    // Keep the original JSON in SQL to preserve bigint values in unrelated rows.
    const objects = table === '"storage"."objects"';
    const filter = objects ? " where bucket_id is distinct from 'card-photos'" : "";
    const expected = objects ? JSON.parse(t.data).filter(row => row.bucket_id !== "card-photos").length : t.count;
    sql("insert into " + table + "(" + columns + ") overriding system value select " + columns +
      " from json_populate_recordset(null::" + table + "," + json(t.data) + ")" + filter + conflict + ";");
    sql("do $$begin if (select count(*) from " + table + ") <> " + expected +
      " then raise exception 'Row count mismatch'; end if; end$$;");
  }
  for (const s of snapshot.sequences) {
    ok(/^\d+$/.test(s.value) && typeof s.called === "boolean", "Invalid sequence");
    sql("select setval('" + quote(s.schema) + "." + quote(s.sequence) + "'," + s.value + "," + s.called + ");");
  }
}
sql("commit;");
