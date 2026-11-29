# Kitchen Table

Shared meal planning, groceries, freezer, and recipes — built around
independent households that all draw from one shared recipe library.

## How it's shaped

- **Households** are private: dinner plan, grocery list, freezer inventory,
  and meal prep all belong to one household and aren't visible to others.
- **Recipes** are shared: any household can add a recipe, and every
  household can browse, favorite, or plan around any recipe — regardless
  of which household added it.

## Stack

- [Next.js](https://nextjs.org) (App Router, TypeScript, Tailwind)
- [Neon](https://neon.com) Postgres, added through Vercel's Storage tab
  (it sleeps when idle and wakes on the next visit, so it never needs a
  manual "restore")
- [Vercel](https://vercel.com): hosting, deploys automatically from `main`

Every package is pinned to an exact version (`.npmrc` has
`save-exact=true`), so nothing changes unless someone changes it on purpose.

## What's in it

- **Home: the week at a glance.** One tile per day for the Saturday-to-Sunday
  week (9 days), anchored to the household's timezone. Tap a tile to change
  that dinner, pick it from a recipe or the freezer, or swap it with another
  day. A "Swap X with Y" control sits under the tiles too.
- **Freezer reminders.** If tomorrow's dinner comes from the freezer, the
  home screen says "Pull tonight for tomorrow". "I pulled it" takes one off
  the freezer count, and pressing it again puts it back.
- **Groceries**: one shared list per household, grouped by store, with three
  states (needed, out of stock, received).
- **Freezer**: searchable inventory with +/- quantity, label and location.
- **Meal Prep**: a batch with a checklist. Finishing it adds the packs to
  the Freezer.
- **Recipes**: shared across every household. Add, favorite, tag, search,
  filter. Only the household that added a recipe can delete it.

Not built yet: editing a saved recipe, nested
"family versions" of a recipe, out-of-stock notifications, a measurement
converter.

## Is it working?

Open `/api/health`. It returns `{"ok":true,"database":"ok"}` when everything
is fine, or a 503 with a hint when the database can't be reached.

## How auth works

A household signs in by picking its name from a dropdown and entering its PIN (`src/app/login`). The PIN is
checked server-side against a bcrypt hash. After 5 wrong PINs in a row the
household is locked for 15 minutes. On success, a signed session cookie is
set (`src/lib/auth/session.ts`), then the picker at `/select-member`
records which person in the household this device is. The PIN can be changed under
Household (needs the current PIN). For a forgotten PIN, "Forgot PIN?" emails
a single-use reset link (valid 30 minutes, at most 3 emails per household
per hour) to the household's email, set on the Household page. Email goes
through [Resend](https://resend.com) and needs `RESEND_API_KEY` in Vercel and
the `familykitchentable.com` domain verified in Resend. Mail comes from
`reset@familykitchentable.com` (override with `EMAIL_FROM`). Every page calls
`requireMember()` and redirects to `/login` or `/select-member` as needed.

The database is only reachable from the Next.js server
(`src/lib/db.ts`), and every household query is scoped to the signed-in
household in code.

## Database setup and changes

`scripts/migrate.mjs` runs before every build (`npm run build`). It creates
or updates the tables, and every statement is safe to re-run. To change the
schema, add an idempotent statement there (`create table if not exists`,
`alter table ... add column if not exists`). If it fails, the Vercel build
fails and the previous version of the site stays live.

The first time it runs against an empty database, if
`NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are still set, it
copies the old data over from Supabase. Once that's done, delete those two
variables in Vercel.

## Local setup

```bash
npm install
cp .env.local.example .env.local   # paste DATABASE_URL from Vercel > Storage
npm run dev
```

Checks (also run automatically on GitHub for every push and pull request):

```bash
npm run lint && npm test && npm run typecheck && npm run build:app
```
