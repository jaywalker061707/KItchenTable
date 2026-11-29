"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = {};
const LAST_HOUSEHOLD_KEY = "kt:last-household";

export function LoginForm({
  households,
}: {
  households: { id: string; name: string }[];
}) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );
  // With one household, it's always that one. Otherwise start on the one
  // this device signed in to last time.
  const [householdId, setHouseholdId] = useState(
    households.length === 1 ? households[0].id : "",
  );

  useEffect(() => {
    if (households.length === 1) return;
    try {
      const last = localStorage.getItem(LAST_HOUSEHOLD_KEY);
      if (last && households.some((h) => h.id === last)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage after mount
        setHouseholdId(last);
      }
    } catch {
      // Storage unavailable (private mode etc.) — just leave it unselected.
    }
  }, [households]);

  function choose(id: string) {
    setHouseholdId(id);
    try {
      localStorage.setItem(LAST_HOUSEHOLD_KEY, id);
    } catch {
      // Not important if this can't be remembered.
    }
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-ghost px-6 py-16 dark:bg-void">
      <form
        action={formAction}
        className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-hairline bg-linen p-6 dark:border-hairline-dark dark:bg-plum"
      >
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="text-sm text-muted dark:text-iris">
            Sign in to your household.
          </p>
        </div>

        <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
          Household
          <select
            // Uncontrolled with a key: after a wrong PIN, React resets the
            // form to defaults, so the default must be the current choice.
            key={householdId}
            name="householdId"
            required
            defaultValue={householdId}
            onChange={(event) => choose(event.target.value)}
            className="rounded-md border border-hairline bg-transparent px-3 py-2 text-ink outline-none focus:border-signal dark:border-hairline-dark dark:bg-plum dark:text-ghost"
          >
            <option value="" disabled>
              Choose your household
            </option>
            {households.map((household) => (
              <option key={household.id} value={household.id}>
                {household.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
          PIN
          <input
            name="pin"
            type="password"
            inputMode="numeric"
            required
            autoComplete="off"
            className="rounded-md border border-hairline bg-transparent px-3 py-2 text-ink outline-none focus:border-signal dark:border-hairline-dark dark:text-ghost"
          />
        </label>

        {state.error && (
          <p className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-signal px-3 py-2 text-sm font-medium text-ghost transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {isPending ? "Signing in..." : "Sign in"}
        </button>

        <Link
          href="/forgot-pin"
          className="text-center text-sm text-muted hover:text-ink dark:hover:text-ghost"
        >
          Forgot PIN?
        </Link>

        <Link
          href="/signup"
          className="text-center text-sm text-muted hover:text-ink dark:hover:text-ghost"
        >
          Need a household? Create one
        </Link>
      </form>
    </div>
  );
}
