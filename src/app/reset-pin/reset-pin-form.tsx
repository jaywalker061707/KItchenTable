"use client";

import { startTransition, useActionState } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { resetPinAction, type ResetPinState } from "./actions";

const inputClass =
  "rounded-md border border-hairline bg-transparent px-3 py-2 text-ink outline-none focus:border-signal dark:border-hairline-dark dark:bg-plum dark:text-ghost";

export function ResetPinForm({
  households,
}: {
  households: { id: string; name: string }[];
}) {
  const [state, formAction, isPending] = useActionState<
    ResetPinState,
    FormData
  >(resetPinAction, {});

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-ghost px-6 py-16 dark:bg-void">
      <div className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-hairline bg-linen p-6 dark:border-hairline-dark dark:bg-plum">
        <Logo />
        {state.newCode ? (
          <>
            <h1 className="font-display text-xl text-ink dark:text-ghost">
              PIN reset
            </h1>
            <p className="text-sm text-ink dark:text-ghost">
              Your old recovery code is used up. Here&apos;s your new one. Save
              it somewhere safe. It&apos;s shown only once.
            </p>
            <p className="select-all rounded-md border border-signal px-3 py-3 text-center font-mono text-lg tracking-wider text-ink dark:text-ghost">
              {state.newCode}
            </p>
            <Link
              href="/login"
              className="rounded-md bg-signal px-3 py-2 text-center text-sm font-medium text-ghost hover:opacity-90"
            >
              Sign in with your new PIN
            </Link>
          </>
        ) : (
          <form
            // Submit by hand instead of action={...}, so a wrong code
            // doesn't wipe the form and the code needn't be retyped.
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              startTransition(() => formAction(data));
            }}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-col gap-1">
              <h1 className="font-display text-xl text-ink dark:text-ghost">
                Forgot PIN
              </h1>
              <p className="text-sm text-muted dark:text-iris">
                Use your household&apos;s recovery code to set a new PIN.
              </p>
            </div>
            <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
              Household
              <select
                name="householdId"
                required
                defaultValue={households.length === 1 ? households[0].id : ""}
                className={inputClass}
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
            <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
              Recovery code
              <input
                name="code"
                type="text"
                required
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="XXXX-XXXX-XXXX-XXXX"
                className={`${inputClass} font-mono`}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
              New PIN
              <input name="newPin" type="password" inputMode="numeric" required autoComplete="new-password" className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
              New PIN again
              <input name="confirmPin" type="password" inputMode="numeric" required autoComplete="new-password" className={inputClass} />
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
              {isPending ? "Resetting..." : "Reset PIN"}
            </button>
            <Link
              href="/login"
              className="text-center text-sm text-muted hover:text-ink dark:hover:text-ghost"
            >
              Back to sign in
            </Link>
          </form>
        )}
      </div>
    </div>
  );
}
