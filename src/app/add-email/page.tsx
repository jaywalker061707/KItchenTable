import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth/require-session";
import { db } from "@/lib/db";
import { AddEmailForm } from "./add-email-form";

export default async function AddEmailPage() {
  const session = await requireMember();
  const [household] = await db()`
    select email from households where id = ${session.householdId}
  `;
  if (household?.email) redirect("/");
  return <AddEmailForm householdName={session.householdName} />;
}
