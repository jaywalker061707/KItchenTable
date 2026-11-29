import Link from "next/link";
import { requireSession } from "@/lib/auth/require-session";
import { db } from "@/lib/db";
import { HouseholdHeader } from "@/components/household-header";
import { removeMemberAction } from "./actions";
import { AddMemberForm } from "./add-member-form";
import { ChangePinForm, RecoveryCodeForm } from "../pin/pin-forms";

export default async function MembersPage() {
  const session = await requireSession();
  const members = await db()`
    select id, display_name from household_members
    where household_id = ${session.householdId}
    order by created_at asc
  `;
  const [household] = await db()`
    select (recovery_code_hash is not null) as has_code
    from households where id = ${session.householdId}
  `;

  return (
    <div className="flex flex-1 flex-col items-center bg-ghost px-6 py-16 dark:bg-void">
      <main className="flex w-full max-w-md flex-col gap-6">
        <HouseholdHeader
          householdName={session.householdName}
          memberName={session.memberName}
        />
        <Link
          href="/"
          className="text-sm text-muted hover:text-ink dark:hover:text-ghost"
        >
          &larr; Back
        </Link>

        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-display text-ink dark:text-ghost">
            Household members
          </h1>
          <p className="text-sm text-muted dark:text-iris">
            Add or remove people as they move in or out.
          </p>
        </div>

        <div className="flex flex-col divide-y divide-hairline rounded-xl border border-hairline dark:divide-hairline-dark dark:border-hairline-dark">
          {(members ?? []).map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between px-4 py-3"
            >
              <span className="text-ink dark:text-ghost">
                {member.display_name}
              </span>
              <form action={removeMemberAction.bind(null, member.id)}>
                <button
                  type="submit"
                  className="text-sm text-red-600 hover:text-red-700 dark:text-red-400"
                >
                  Remove
                </button>
              </form>
            </div>
          ))}
          {(!members || members.length === 0) && (
            <p className="px-4 py-3 text-sm text-muted dark:text-iris">
              No members yet.
            </p>
          )}
        </div>

        <AddMemberForm />

        <h2
          id="pin"
          className="pt-4 text-xl font-display text-ink dark:text-ghost"
        >
          PIN
        </h2>
        <ChangePinForm />
        <RecoveryCodeForm hasCode={!!household?.has_code} />
      </main>
    </div>
  );
}
