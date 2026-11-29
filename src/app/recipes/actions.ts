"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/auth/require-session";

function linesToArray(raw: string): string[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export async function addRecipeAction(formData: FormData) {
  const session = await requireMember();
  const title = String(formData.get("title") ?? "").trim();
  const sourceUrl = String(formData.get("sourceUrl") ?? "").trim();
  const ingredients = linesToArray(String(formData.get("ingredients") ?? ""));
  const instructions = linesToArray(
    String(formData.get("instructions") ?? ""),
  );
  const tags = String(formData.get("tags") ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);

  if (!title) return;

  await db()`
    insert into recipes (
      title, source_url, ingredients, instructions, tags,
      created_by_household_id, created_by_member_name
    ) values (
      ${title}, ${sourceUrl || null}, ${JSON.stringify(ingredients)}::jsonb,
      ${JSON.stringify(instructions)}::jsonb, ${tags},
      ${session.householdId}, ${session.memberName}
    )
  `;
  revalidatePath("/recipes");
}

export async function toggleFavoriteAction(recipeId: string) {
  const session = await requireMember();
  if (!isUuid(recipeId)) return;
  const sql = db();
  const deleted = await sql`
    delete from recipe_favorites
    where recipe_id = ${recipeId} and household_id = ${session.householdId}
    returning id
  `;
  if (deleted.length === 0) {
    await sql`
      insert into recipe_favorites (recipe_id, household_id)
      values (${recipeId}, ${session.householdId})
      on conflict do nothing
    `;
  }
  revalidatePath("/recipes");
}

export async function deleteRecipeAction(recipeId: string) {
  const session = await requireMember();
  if (!isUuid(recipeId)) return;
  // Only the household that added a recipe can remove it — it's a shared
  // library, not a free-for-all, so one household can't delete another's
  // contribution.
  await db()`
    delete from recipes
    where id = ${recipeId} and created_by_household_id = ${session.householdId}
  `;
  revalidatePath("/recipes");
}
