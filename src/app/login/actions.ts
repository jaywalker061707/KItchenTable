"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth/session";

export type LoginState = { error?: string };

/** After this many wrong PINs in a row, the household is locked briefly. */
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function loginAction(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const householdName = String(formData.get("householdName") ?? "").trim();
  const pin = String(formData.get("pin") ?? "").trim();

  if (!householdName || !pin) {
    return { error: "Enter your household name and PIN." };
  }

  const sql = db();
  const [household] = await sql`
    select id, name, pin_hash, failed_pin_attempts, locked_until
    from households
    where lower(name) = lower(${householdName})
  `;

  if (!household) {
    return { error: "Household not found or PIN incorrect." };
  }

  const lockedUntil = household.locked_until
    ? new Date(household.locked_until)
    : null;
  if (lockedUntil && lockedUntil > new Date()) {
    const minutes = Math.max(
      1,
      Math.ceil((lockedUntil.getTime() - Date.now()) / 60_000),
    );
    return {
      error: `Too many wrong PINs. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }

  const matches = await bcrypt.compare(pin, household.pin_hash);
  if (!matches) {
    // Count the miss; on the 5th in a row, lock for 15 minutes and start
    // the count over.
    await sql`
      update households set
        failed_pin_attempts = case
          when failed_pin_attempts + 1 >= ${MAX_FAILED_ATTEMPTS} then 0
          else failed_pin_attempts + 1 end,
        locked_until = case
          when failed_pin_attempts + 1 >= ${MAX_FAILED_ATTEMPTS}
            then now() + make_interval(mins => ${LOCK_MINUTES})
          else locked_until end
      where id = ${household.id}
    `;
    return { error: "Household not found or PIN incorrect." };
  }

  await sql`
    update households set failed_pin_attempts = 0, locked_until = null
    where id = ${household.id}
  `;

  await setSessionCookie({
    householdId: household.id,
    householdName: household.name,
  });
  redirect("/select-member");
}
