"use client";

import { useActionState } from "react";
import {
  changePinAction,
  setHouseholdEmailAction,
  type ChangePinState,
  type EmailState,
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

export function HouseholdEmailForm({ email }: { email: string | null }) {
  const [state, formAction, isPending] = useActionState<EmailState, FormData>(
    setHouseholdEmailAction,
    {},
  );

  return (
    <form action={formAction} className={cardClass}>
      <h2 className="text-sm font-medium text-ink dark:text-ghost">
        Email for PIN resets
      </h2>
      <p className="text-sm text-muted dark:text-iris">
        If the PIN is forgotten, &quot;Forgot PIN?&quot; on the sign-in screen
        emails a reset link here.
      </p>
      <input
        // Keyed so the box shows the saved value after React resets the form.
        key={email ?? ""}
        name="email"
        type="email"
        defaultValue={email ?? ""}
        placeholder="you@example.com"
        autoComplete="email"
        className={inputClass}
      />
      {state.error && (
        <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>
      )}
      {state.saved && !state.error && (
        <p className="text-sm text-signal">Saved.</p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="rounded-md border border-hairline px-3 py-2 text-sm text-ink hover:border-signal disabled:opacity-60 dark:border-hairline-dark dark:text-ghost"
      >
        {isPending ? "Saving..." : "Save email"}
      </button>
    </form>
  );
}
