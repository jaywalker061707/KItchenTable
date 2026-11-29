import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession, type Session } from "./session";

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  // A cookie can outlive its household (for example after a database
  // move). Send them back to sign in rather than failing later.
  const sql = db();
  const [household] = await sql`
    select id from households where id = ${session.householdId}
  `;
  if (!household) {
    redirect("/login");
  }

  return session;
}

export async function requireMember(): Promise<
  Session & { memberId: string; memberName: string }
> {
  const session = await requireSession();
  if (!session.memberId || !session.memberName) {
    redirect("/select-member");
  }

  // Re-verify the member still belongs to this household on every load —
  // if someone else removed them (moved out, etc.), bounce back to the
  // picker instead of trusting a stale cookie.
  const sql = db();
  const [member] = await sql`
    select id from household_members
    where id = ${session.memberId} and household_id = ${session.householdId}
  `;

  if (!member) {
    redirect("/select-member");
  }

  return session as Session & { memberId: string; memberName: string };
}
