"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/auth/require-session";

const STATUSES = ["needed", "out_of_stock", "received"] as const;

export async function addGroceryItemAction(formData: FormData) {
  const session = await requireMember();
  const store = String(formData.get("store") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const quantity = String(formData.get("quantity") ?? "").trim();
  if (!store || !name) return;

  await db()`
    insert into grocery_items (household_id, store, name, quantity)
    values (${session.householdId}, ${store}, ${name}, ${quantity || null})
  `;
  revalidatePath("/groceries");
}

export async function setGroceryStatusAction(
  itemId: string,
  status: (typeof STATUSES)[number],
) {
  const session = await requireMember();
  if (!isUuid(itemId) || !STATUSES.includes(status)) return;
  await db()`
    update grocery_items set status = ${status}
    where id = ${itemId} and household_id = ${session.householdId}
  `;
  revalidatePath("/groceries");
}

export async function removeGroceryItemAction(itemId: string) {
  const session = await requireMember();
  if (!isUuid(itemId)) return;
  await db()`
    delete from grocery_items
    where id = ${itemId} and household_id = ${session.householdId}
  `;
  revalidatePath("/groceries");
}
