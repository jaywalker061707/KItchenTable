"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/auth/require-session";

export async function addFreezerItemAction(formData: FormData) {
  const session = await requireMember();
  const name = String(formData.get("name") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const quantityRaw = String(formData.get("quantity") ?? "1").trim();
  const parsed = Number.parseFloat(quantityRaw);
  const quantity = Number.isFinite(parsed) && parsed >= 0 ? parsed : 1;

  if (!name) return;

  await db()`
    insert into freezer_items (household_id, name, label, location, quantity)
    values (${session.householdId}, ${name}, ${label || null}, ${location || null}, ${quantity})
  `;
  revalidatePath("/freezer");
  revalidatePath("/");
}

export async function adjustFreezerQuantityAction(
  itemId: string,
  delta: number,
) {
  const session = await requireMember();
  if (!isUuid(itemId) || !Number.isFinite(delta)) return;
  await db()`
    update freezer_items
    set quantity = greatest(0, quantity + ${delta}), updated_at = now()
    where id = ${itemId} and household_id = ${session.householdId}
  `;
  revalidatePath("/freezer");
  revalidatePath("/");
}

export async function removeFreezerItemAction(itemId: string) {
  const session = await requireMember();
  if (!isUuid(itemId)) return;
  await db()`
    delete from freezer_items
    where id = ${itemId} and household_id = ${session.householdId}
  `;
  revalidatePath("/freezer");
  revalidatePath("/");
}
