"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { requireSession } from "@/lib/auth/require-session";

export type AddMemberState = { error?: string };

export async function addMemberAction(
  _prevState: AddMemberState,
  formData: FormData,
): Promise<AddMemberState> {
  const session = await requireSession();
  const name = String(formData.get("displayName") ?? "").trim();
  if (!name) {
    return { error: "Enter a name." };
  }

  try {
    await db()`
      insert into household_members (household_id, display_name)
      values (${session.householdId}, ${name})
    `;
  } catch (error) {
    console.error("addMember failed", error);
    return { error: "Something went wrong adding that member." };
  }

  revalidatePath("/household/members");
  revalidatePath("/select-member");
  return {};
}

export async function removeMemberAction(memberId: string) {
  const session = await requireSession();
  if (!isUuid(memberId)) return;
  await db()`
    delete from household_members
    where id = ${memberId} and household_id = ${session.householdId}
  `;
  revalidatePath("/household/members");
  revalidatePath("/select-member");
}
