import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth/require-session";
import { db } from "@/lib/db";
import { HouseholdHeader } from "@/components/household-header";
import {
  addDays,
  formatDayLabel,
  formatISODate,
  formatShortDay,
  isISODate,
  parseISODate,
  weekAnchor,
} from "@/lib/dates";
import { getPlanEntries, mealLabel } from "@/lib/week";
import { clearDayAction, saveDayAction, swapDaysAction } from "../actions";

const inputClass =
  "w-full rounded-md border border-hairline bg-transparent px-3 py-2 text-sm text-ink outline-none focus:border-signal dark:border-hairline-dark dark:bg-plum dark:text-ghost";

export default async function DayPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const session = await requireMember();
  const { date: dateStr } = await params;
  if (!isISODate(dateStr)) notFound();

  const date = parseISODate(dateStr);
  const sql = db();

  // Swap targets: the week before and after this day.
  const nearby = Array.from({ length: 15 }, (_, i) => addDays(date, i - 7));
  const entries = await getPlanEntries(
    session.householdId,
    formatISODate(nearby[0]),
    formatISODate(nearby[nearby.length - 1]),
  );
  const entry = entries.get(dateStr);

  const recipes = await sql`
    select r.id, r.title, (f.id is not null) as favorite
    from recipes r
    left join recipe_favorites f
      on f.recipe_id = r.id and f.household_id = ${session.householdId}
    order by (f.id is not null) desc, lower(r.title) asc
  `;
  const freezerItems = await sql`
    select id, name, quantity::float8 as quantity from freezer_items
    where household_id = ${session.householdId}
      and (quantity > 0 or id = ${entry?.freezer_item_id ?? null})
    order by lower(name) asc
  `;

  const weekHref = `/?start=${formatISODate(weekAnchor(date))}`;

  return (
    <div className="flex flex-1 flex-col items-center bg-ghost px-4 py-10 sm:px-6 sm:py-16 dark:bg-void">
      <main className="flex w-full max-w-md flex-col gap-6">
        <HouseholdHeader
          householdName={session.householdName}
          memberName={session.memberName}
        />
        <Link
          href={weekHref}
          className="text-sm text-muted hover:text-ink dark:text-iris dark:hover:text-ghost"
        >
          &larr; Back to the week
        </Link>

        <h1 className="font-display text-2xl text-ink dark:text-ghost">
          {formatDayLabel(date)}
        </h1>

        <form
          action={saveDayAction}
          className="flex flex-col gap-4 rounded-xl border border-hairline bg-linen p-4 dark:border-hairline-dark dark:bg-plum"
        >
          <input type="hidden" name="planDate" value={dateStr} />

          <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
            Dinner
            <input
              name="mealName"
              type="text"
              defaultValue={entry?.meal_name ?? ""}
              placeholder="Leave blank to use the recipe or freezer item"
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
            From a recipe
            <select
              name="recipeId"
              defaultValue={entry?.recipe_id ?? ""}
              className={inputClass}
            >
              <option value="">None</option>
              {recipes.map((recipe) => (
                <option key={recipe.id} value={recipe.id}>
                  {recipe.favorite ? "★ " : ""}
                  {recipe.title}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
            From the freezer
            <select
              name="freezerItemId"
              defaultValue={entry?.freezer_item_id ?? ""}
              className={inputClass}
            >
              <option value="">Nothing to pull</option>
              {freezerItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.quantity} left)
                </option>
              ))}
            </select>
            <span className="text-xs text-muted dark:text-iris">
              You&apos;ll get a reminder the night before to pull it out.
            </span>
          </label>

          <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
            Note
            <input
              name="note"
              type="text"
              defaultValue={entry?.note ?? ""}
              placeholder="Side, missing ingredient..."
              className={inputClass}
            />
          </label>

          <button
            type="submit"
            className="rounded-md bg-signal px-3 py-2 text-sm font-medium text-ghost hover:opacity-90"
          >
            Save
          </button>
        </form>

        {entry && (
          <form action={clearDayAction.bind(null, dateStr)}>
            <button
              type="submit"
              className="text-sm text-red-600 hover:text-red-700 dark:text-red-400"
            >
              Clear this day (make it an open night)
            </button>
          </form>
        )}

        <form
          action={swapDaysAction}
          className="flex flex-col gap-2 rounded-xl border border-hairline p-4 dark:border-hairline-dark"
        >
          <input type="hidden" name="dayA" value={dateStr} />
          <input type="hidden" name="returnTo" value={weekHref} />
          <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
            Swap this day with
            <select
              name="dayB"
              defaultValue={formatISODate(addDays(date, 1))}
              className={inputClass}
            >
              {nearby
                .filter((d) => formatISODate(d) !== dateStr)
                .map((d) => {
                  const value = formatISODate(d);
                  const { weekday, day } = formatShortDay(d);
                  return (
                    <option key={value} value={value}>
                      {weekday} {day} · {mealLabel(entries.get(value)) ?? "open"}
                    </option>
                  );
                })}
            </select>
          </label>
          <button
            type="submit"
            className="rounded-md border border-hairline px-3 py-2 text-sm text-ink hover:border-signal dark:border-hairline-dark dark:text-ghost"
          >
            Swap
          </button>
        </form>
      </main>
    </div>
  );
}
