"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { requestPinResetAction, type ForgotPinState } from "./actions";

export function ForgotPinForm({
  households,
}: {
  households: { id: string; name: string }[];
}) {
  const [state, formAction, isPending] = useActionState<
    ForgotPinState,
    FormData
  >(requestPinResetAction, {});
  const [householdId, setHouseholdId] = useState(
    households.length === 1 ? households[0].id : "",
  );

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-ghost px-6 py-16 dark:bg-void">
      <div className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-hairline bg-linen p-6 dark:border-hairline-dark dark:bg-plum">
        <Logo />
        <h1 className="font-display text-xl text-ink dark:text-ghost">
          Forgot PIN
        </h1>
        {state.sentTo ? (
          <p className="text-sm text-ink dark:text-ghost">
            Check your email ({state.sentTo}) for a link to set a new PIN. It
            works once, for 30 minutes. If it isn&apos;t there in a minute,
            check the spam folder.
          </p>
        ) : (
          <form action={formAction} className="flex flex-col gap-4">
            <p className="text-sm text-muted dark:text-iris">
              We&apos;ll email a reset link to the address saved for your
              household.
            </p>
            <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
              Household
              <select
                // Keyed so React's after-submit form reset keeps the choice.
                key={householdId}
                name="householdId"
                required
                defaultValue={householdId}
                onChange={(event) => setHouseholdId(event.target.value)}
                className="rounded-md border border-hairline bg-transparent px-3 py-2 text-ink outline-none focus:border-signal dark:border-hairline-dark dark:bg-plum dark:text-ghost"
              >
                <option value="" disabled>
                  Choose your household
                </option>
                {households.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </label>
            {state.error && (
              <p className="text-sm text-red-600 dark:text-red-400">
                {state.error}
              </p>
            )}
            <button
              type="submit"
              disabled={isPending}
              className="rounded-md bg-signal px-3 py-2 text-sm font-medium text-ghost hover:opacity-90 disabled:opacity-60"
            >
              {isPending ? "Sending..." : "Email me a reset link"}
            </button>
          </form>
        )}
        <Link
          href="/login"
          className="text-center text-sm text-muted hover:text-ink dark:hover:text-ghost"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
