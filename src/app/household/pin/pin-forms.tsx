"use client";

import { useActionState } from "react";
import {
  changePinAction,
  createRecoveryCodeAction,
  type ChangePinState,
  type RecoveryCodeState,
} from "./actions";

const inputClass =
  "rounded-md border border-hairline bg-transparent px-3 py-2 text-ink outline-none focus:border-signal dark:border-hairline-dark dark:text-ghost";
const cardClass =
  "flex flex-col gap-3 rounded-xl border border-hairline bg-linen p-4 dark:border-hairline-dark dark:bg-plum";

export function ChangePinForm() {
  const [state, formAction, isPending] = useActionState<
    ChangePinState,
    FormData
  >(changePinAction, {});

  return (
    <form action={formAction} className={cardClass}>
      <h2 className="text-sm font-medium text-ink dark:text-ghost">
        Change PIN
      </h2>
      {(["currentPin", "newPin", "confirmPin"] as const).map((name) => (
        <label
          key={name}
          className="flex flex-col gap-1 text-sm text-ink dark:text-ghost"
        >
          {name === "currentPin"
            ? "Current PIN"
            : name === "newPin"
              ? "New PIN"
              : "New PIN again"}
          <input
            name={name}
            type="password"
            inputMode="numeric"
            required
            autoComplete={name === "currentPin" ? "current-password" : "new-password"}
            className={inputClass}
          />
        </label>
      ))}
      {state.error && (
        <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}
      {state.done && (
        <p className="text-sm text-signal">
          PIN changed. Use the new one next time you sign in.
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-signal px-3 py-2 text-sm font-medium text-ghost hover:opacity-90 disabled:opacity-60"
      >
        {isPending ? "Saving..." : "Change PIN"}
      </button>
    </form>
  );
}

export function RecoveryCodeForm({ hasCode }: { hasCode: boolean }) {
  const [state, formAction, isPending] = useActionState<RecoveryCodeState>(
    createRecoveryCodeAction,
    {},
  );

  return (
    <form action={formAction} className={cardClass}>
      <h2 className="text-sm font-medium text-ink dark:text-ghost">
        Forgot-PIN recovery code
      </h2>
      {state.code ? (
        <>
          <p className="text-sm text-ink dark:text-ghost">
            Save this somewhere safe, like a photo, your password manager, or
            a note on the fridge. It&apos;s shown only once. Use it on the
            sign-in screen under &quot;Forgot PIN?&quot;.
          </p>
          <p className="select-all rounded-md border border-signal px-3 py-3 text-center font-mono text-lg tracking-wider text-ink dark:text-ghost">
            {state.code}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted dark:text-iris">
          {hasCode
            ? "Your household has a recovery code. Making a new one replaces the old one."
            : "You don't have one yet. Without it, a forgotten PIN can only be reset from a device that's still signed in."}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md border border-hairline px-3 py-2 text-sm text-ink hover:border-signal disabled:opacity-60 dark:border-hairline-dark dark:text-ghost"
      >
        {isPending
          ? "Making..."
          : state.code || hasCode
            ? "Make a new code"
            : "Make a recovery code"}
      </button>
    </form>
  );
}
