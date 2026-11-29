// Runs before every build (see "build" in package.json).
//
// 1. Creates or updates the database tables. Every statement is safe to
//    run again, so this is a no-op once the database is set up.
// 2. One time only: if the database has no households yet and the old
//    Supabase credentials are still set in Vercel, copies the old data
//    over. If Supabase can't be reached, it logs a warning and the build
//    carries on.
//
// With no DATABASE_URL (local build without a database, CI), it skips
// everything.

import { neon, neonConfig } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
if (!url) {
  console.log("[migrate] No DATABASE_URL set, skipping database setup.");
  process.exit(0);
}

if (process.env.NEON_FETCH_ENDPOINT) {
  neonConfig.fetchEndpoint = process.env.NEON_FETCH_ENDPOINT; // local testing only
}
const sql = neon(url);

const statements = [
  `create extension if not exists "pgcrypto"`,

  `create table if not exists households (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    pin_hash text not null,
    timezone text not null default 'UTC',
    failed_pin_attempts integer not null default 0,
    locked_until timestamptz,
    created_at timestamptz not null default now()
  )`,
  `alter table households add column if not exists failed_pin_attempts integer not null default 0`,
  `alter table households add column if not exists locked_until timestamptz`,
  `create unique index if not exists households_name_unique_idx on households (lower(name))`,
  // Where forgot-PIN reset links are emailed (null = not set up).
  `alter table households add column if not exists email text`,

  // One row per emailed reset link. Only a SHA-256 hash of the link's
  // token is stored, so the database alone can't be used to reset a PIN.
  `create table if not exists pin_reset_tokens (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references households (id) on delete cascade,
    token_hash text not null unique,
    expires_at timestamptz not null,
    used_at timestamptz,
    created_at timestamptz not null default now()
  )`,

  `create table if not exists household_members (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references households (id) on delete cascade,
    display_name text not null,
    created_at timestamptz not null default now()
  )`,

  `create table if not exists recipes (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    source_url text,
    ingredients jsonb not null default '[]',
    instructions jsonb not null default '[]',
    tags text[] not null default '{}',
    created_by_household_id uuid references households (id) on delete set null,
    created_by_member_name text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,

  `create table if not exists recipe_favorites (
    id uuid primary key default gen_random_uuid(),
    recipe_id uuid not null references recipes (id) on delete cascade,
    household_id uuid not null references households (id) on delete cascade,
    created_at timestamptz not null default now(),
    unique (recipe_id, household_id)
  )`,

  `create table if not exists freezer_items (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references households (id) on delete cascade,
    name text not null,
    label text,
    quantity numeric not null default 0,
    location text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,

  `create table if not exists meal_plan_entries (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references households (id) on delete cascade,
    plan_date date not null,
    recipe_id uuid references recipes (id) on delete set null,
    freezer_item_id uuid references freezer_items (id) on delete set null,
    freezer_pulled_at timestamptz,
    meal_name text,
    note text,
    created_at timestamptz not null default now()
  )`,
  `alter table meal_plan_entries add column if not exists freezer_item_id uuid references freezer_items (id) on delete set null`,
  `alter table meal_plan_entries add column if not exists freezer_pulled_at timestamptz`,
  // One dinner per household per day.
  `create unique index if not exists meal_plan_entries_day_idx on meal_plan_entries (household_id, plan_date)`,

  `create table if not exists grocery_items (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references households (id) on delete cascade,
    store text not null,
    name text not null,
    quantity text,
    status text not null default 'needed' check (status in ('needed', 'out_of_stock', 'received')),
    created_at timestamptz not null default now()
  )`,

  `create table if not exists prep_batches (
    id uuid primary key default gen_random_uuid(),
    household_id uuid not null references households (id) on delete cascade,
    name text not null,
    steps jsonb not null default '[]',
    packs_produced integer,
    completed_at timestamptz,
    created_at timestamptz not null default now()
  )`,
];

for (const statement of statements) {
  await sql.query(statement);
}
console.log("[migrate] Database tables are up to date.");

// Tables in dependency order, with the columns to copy from Supabase.
const IMPORT_TABLES = [
  ["households", ["id", "name", "pin_hash", "timezone", "created_at"]],
  ["household_members", ["id", "household_id", "display_name", "created_at"]],
  [
    "recipes",
    [
      "id", "title", "source_url", "ingredients", "instructions", "tags",
      "created_by_household_id", "created_by_member_name", "created_at", "updated_at",
    ],
  ],
  ["recipe_favorites", ["id", "recipe_id", "household_id", "created_at"]],
  [
    "freezer_items",
    ["id", "household_id", "name", "label", "quantity", "location", "created_at", "updated_at"],
  ],
  [
    "meal_plan_entries",
    ["id", "household_id", "plan_date", "recipe_id", "meal_name", "note", "created_at"],
  ],
  [
    "grocery_items",
    ["id", "household_id", "store", "name", "quantity", "status", "created_at"],
  ],
  [
    "prep_batches",
    ["id", "household_id", "name", "steps", "packs_produced", "completed_at", "created_at"],
  ],
];

async function importFromSupabaseOnce() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) return;

  const [{ count }] = await sql`select count(*)::int as count from households`;
  if (count > 0) return; // Already imported (or already in use).

  console.log("[migrate] New database is empty; copying data from Supabase...");
  try {
    const data = {};
    for (const [table] of IMPORT_TABLES) {
      const response = await fetch(`${supabaseUrl}/rest/v1/${table}?select=*`, {
        headers: { apikey: supabaseKey, authorization: `Bearer ${supabaseKey}` },
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) {
        throw new Error(`${table}: HTTP ${response.status} ${await response.text()}`);
      }
      data[table] = await response.json();
    }

    const queries = IMPORT_TABLES.filter(([table]) => data[table].length > 0).map(
      ([table, columns]) => {
        const columnList = columns.join(", ");
        // json_populate_recordset maps each JSON row onto the table's
        // column types; "on conflict do nothing" skips duplicate days.
        return sql.query(
          `insert into ${table} (${columnList})
           select ${columnList} from json_populate_recordset(null::${table}, $1::json)
           on conflict do nothing`,
          [JSON.stringify(data[table])],
        );
      },
    );
    await sql.transaction(queries);

    const summary = IMPORT_TABLES.map(([table]) => `${table}: ${data[table].length}`).join(", ");
    console.log(`[migrate] Copied from Supabase (${summary}).`);
  } catch (error) {
    console.warn(
      "[migrate] Could not copy data from Supabase. The app will start with an empty database. " +
        "If the Supabase project is paused, restore it and redeploy to try again.",
      error instanceof Error ? error.message : error,
    );
  }
}

await importFromSupabaseOnce();
