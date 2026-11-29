"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import {
  saveEmailAndContinueAction,
  type EmailState,
} from "../household/pin/actions";

export function AddEmailForm({ householdName }: { householdName: string }) {
  const [state, formAction, isPending] = useActionState<EmailState, FormData>(
    saveEmailAndContinueAction,
    {},
  );

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-ghost px-6 py-16 dark:bg-void">
      <form
        action={formAction}
        className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-hairline bg-linen p-6 dark:border-hairline-dark dark:bg-plum"
      >
        <Logo />
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-xl text-ink dark:text-ghost">
            Add an email for {householdName}
          </h1>
          <p className="text-sm text-muted dark:text-iris">
            If anyone forgets the PIN, &quot;Forgot PIN?&quot; sends a reset
            link here. Use an email someone in the household checks.
          </p>
        </div>
        <input type="hidden" name="required" value="1" />
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          className="rounded-md border border-hairline bg-transparent px-3 py-2 text-ink outline-none focus:border-signal dark:border-hairline-dark dark:text-ghost"
        />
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
          {isPending ? "Saving..." : "Save and continue"}
        </button>
        <Link
          href="/"
          className="text-center text-sm text-muted hover:text-ink dark:hover:text-ghost"
        >
          Not now (we&apos;ll ask again next sign-in)
        </Link>
      </form>
    </div>
  );
}
