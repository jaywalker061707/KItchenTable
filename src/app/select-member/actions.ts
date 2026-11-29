"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { requireSession } from "@/lib/auth/require-session";
import { setSessionMember } from "@/lib/auth/session";

export async function selectMemberAction(memberId: string) {
  const session = await requireSession();
  if (!isUuid(memberId)) redirect("/select-member");
  const sql = db();
  const [member] = await sql`
    select id, display_name from household_members
    where id = ${memberId} and household_id = ${session.householdId}
  `;

  if (!member) {
    redirect("/select-member");
  }

  await setSessionMember({ id: member.id, name: member.display_name });

  // Ask for a PIN-reset email at every sign-in until one is saved.
  const [household] = await sql`
    select email from households where id = ${session.householdId}
  `;
  redirect(household?.email ? "/" : "/add-email");
}
