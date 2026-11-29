import { db } from "@/lib/db";
import { todayInTimezone } from "@/lib/dates";

export type PlanEntry = {
  id: string;
  plan_date: string;
  meal_name: string | null;
  note: string | null;
  recipe_id: string | null;
  recipe_title: string | null;
  freezer_item_id: string | null;
  freezer_item_name: string | null;
  freezer_item_quantity: number | null;
  freezer_pulled_at: string | null;
};

export async function getHouseholdToday(householdId: string) {
  const [household] = await db()`
    select timezone from households where id = ${householdId}
  `;
  return todayInTimezone(household?.timezone ?? "UTC");
}

/** Dinner plan entries between two "YYYY-MM-DD" dates (inclusive), keyed by date. */
export async function getPlanEntries(
  householdId: string,
  fromDate: string,
  toDate: string,
): Promise<Map<string, PlanEntry>> {
  const rows = (await db()`
    select
      e.id,
      e.plan_date::text as plan_date,
      e.meal_name,
      e.note,
      e.recipe_id,
      r.title as recipe_title,
      e.freezer_item_id,
      f.name as freezer_item_name,
      f.quantity::float8 as freezer_item_quantity,
      e.freezer_pulled_at::text as freezer_pulled_at
    from meal_plan_entries e
    left join recipes r on r.id = e.recipe_id
    left join freezer_items f
      on f.id = e.freezer_item_id and f.household_id = e.household_id
    where e.household_id = ${householdId}
      and e.plan_date between ${fromDate}::date and ${toDate}::date
  `) as PlanEntry[];
  return new Map(rows.map((row) => [row.plan_date, row]));
}

/** What to show for a day: the typed name, else the recipe or freezer item it came from. */
export function mealLabel(entry: PlanEntry | undefined): string | null {
  if (!entry) return null;
  return (
    entry.meal_name || entry.recipe_title || entry.freezer_item_name || null
  );
}
