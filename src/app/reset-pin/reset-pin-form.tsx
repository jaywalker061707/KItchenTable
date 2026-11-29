"use client";

import { useActionState } from "react";
import Link from "next/link";
import { resetPinAction, type ResetPinState } from "./actions";

const inputClass =
  "rounded-md border border-hairline bg-transparent px-3 py-2 text-ink outline-none focus:border-signal dark:border-hairline-dark dark:text-ghost";

export function ResetPinForm({ token }: { token: string }) {
  const [state, formAction, isPending] = useActionState<
    ResetPinState,
    FormData
  >(resetPinAction.bind(null, token), {});

  if (state.done) {
    return (
      <>
        <p className="text-sm text-ink dark:text-ghost">
          Your PIN is changed.
        </p>
        <Link
          href="/login"
          className="rounded-md bg-signal px-3 py-2 text-center text-sm font-medium text-ghost hover:opacity-90"
        >
          Sign in
        </Link>
      </>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
        New PIN
        <input name="newPin" type="password" inputMode="numeric" required autoComplete="new-password" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm text-ink dark:text-ghost">
        New PIN again
        <input name="confirmPin" type="password" inputMode="numeric" required autoComplete="new-password" className={inputClass} />
      </label>
      {state.error && (
        <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-signal px-3 py-2 text-sm font-medium text-ghost hover:opacity-90 disabled:opacity-60"
      >
        {isPending ? "Saving..." : "Save new PIN"}
      </button>
    </form>
  );
}
