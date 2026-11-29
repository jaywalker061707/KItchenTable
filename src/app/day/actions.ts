"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/auth/require-session";
import {
  isISODate,
  parseISODate,
  formatISODate,
  weekAnchor,
} from "@/lib/dates";

function weekHref(planDate: string) {
  return `/?start=${formatISODate(weekAnchor(parseISODate(planDate)))}`;
}

function optionalId(value: FormDataEntryValue | null): string | null {
  const text = String(value ?? "");
  return isUuid(text) ? text : null;
}

/** Save (or clear, if everything is blank) one day's dinner, then go back to the week. */
export async function saveDayAction(formData: FormData) {
  const session = await requireMember();
  const planDate = String(formData.get("planDate") ?? "");
  if (!isISODate(planDate)) return;

  const mealName = String(formData.get("mealName") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  const recipeId = optionalId(formData.get("recipeId"));
  const freezerItemId = optionalId(formData.get("freezerItemId"));

  const sql = db();

  if (!mealName && !recipeId && !freezerItemId) {
    await sql`
      delete from meal_plan_entries
      where household_id = ${session.householdId} and plan_date = ${planDate}::date
    `;
  } else {
    // Only accept a freezer item that belongs to this household.
    const [freezerItem] = freezerItemId
      ? await sql`
          select id from freezer_items
          where id = ${freezerItemId} and household_id = ${session.householdId}
        `
      : [];
    const [recipe] = recipeId
      ? await sql`select id from recipes where id = ${recipeId}`
      : [];

    await sql`
      insert into meal_plan_entries
        (household_id, plan_date, meal_name, note, recipe_id, freezer_item_id)
      values (
        ${session.householdId}, ${planDate}::date, ${mealName || null},
        ${note || null}, ${recipe?.id ?? null}, ${freezerItem?.id ?? null}
      )
      on conflict (household_id, plan_date) do update set
        meal_name = excluded.meal_name,
        note = excluded.note,
        recipe_id = excluded.recipe_id,
        freezer_pulled_at = case
          when meal_plan_entries.freezer_item_id is not distinct from excluded.freezer_item_id
            then meal_plan_entries.freezer_pulled_at
          else null end,
        freezer_item_id = excluded.freezer_item_id
    `;
  }

  revalidatePath("/");
  redirect(weekHref(planDate));
}

export async function clearDayAction(planDate: string) {
  const session = await requireMember();
  if (!isISODate(planDate)) return;
  await db()`
    delete from meal_plan_entries
    where household_id = ${session.householdId} and plan_date = ${planDate}::date
  `;
  revalidatePath("/");
  redirect(weekHref(planDate));
}

/** Swap the dinners on two days (either day may be empty). */
export async function swapDaysAction(formData: FormData) {
  const session = await requireMember();
  const dayA = String(formData.get("dayA") ?? "");
  const dayB = String(formData.get("dayB") ?? "");
  const returnTo = String(formData.get("returnTo") ?? "");
  if (!isISODate(dayA) || !isISODate(dayB) || dayA === dayB) return;

  const sql = db();
  const rows = await sql`
    select id, plan_date::text as plan_date, recipe_id, freezer_item_id,
      freezer_pulled_at, meal_name, note, created_at
    from meal_plan_entries
    where household_id = ${session.householdId}
      and plan_date in (${dayA}::date, ${dayB}::date)
  `;

  if (rows.length > 0) {
    // Delete both days, then re-insert each on the other day, in one
    // transaction (the one-dinner-per-day rule rules out a direct swap).
    await sql.transaction([
      sql`
        delete from meal_plan_entries
        where household_id = ${session.householdId}
          and plan_date in (${dayA}::date, ${dayB}::date)
      `,
      ...rows.map(
        (row) => sql`
          insert into meal_plan_entries
            (id, household_id, plan_date, recipe_id, freezer_item_id,
             freezer_pulled_at, meal_name, note, created_at)
          values (
            ${row.id}, ${session.householdId},
            ${row.plan_date === dayA ? dayB : dayA}::date,
            ${row.recipe_id}, ${row.freezer_item_id}, ${row.freezer_pulled_at},
            ${row.meal_name}, ${row.note}, ${row.created_at}
          )
        `,
      ),
    ]);
  }

  revalidatePath("/");
  redirect(returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : weekHref(dayA));
}

/**
 * "Pulled it out" for a dinner that comes from the freezer: takes one off
 * the freezer count. Pressing it again puts it back.
 */
export async function togglePulledAction(entryId: string) {
  const session = await requireMember();
  if (!isUuid(entryId)) return;
  await db()`
    with entry as (
      update meal_plan_entries
      set freezer_pulled_at = case when freezer_pulled_at is null then now() else null end
      where id = ${entryId} and household_id = ${session.householdId}
        and freezer_item_id is not null
      returning freezer_item_id, freezer_pulled_at
    )
    update freezer_items f
    set quantity = greatest(0, f.quantity + case when entry.freezer_pulled_at is null then 1 else -1 end),
        updated_at = now()
    from entry
    where f.id = entry.freezer_item_id and f.household_id = ${session.householdId}
  `;
  revalidatePath("/");
  revalidatePath("/freezer");
}
