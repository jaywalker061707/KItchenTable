import { db } from "@/lib/db";

/** After this many wrong PINs in a row, lock briefly. */
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;
export const MIN_PIN_LENGTH = 4;

/** The "try again in N minutes" message, or null if not locked. */
export function lockMessage(lockedUntil: unknown): string | null {
  if (!lockedUntil) return null;
  const until = new Date(lockedUntil as string);
  if (until <= new Date()) return null;
  const minutes = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60_000));
  return `Too many wrong tries. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

/**
 * Count a wrong PIN; on the 5th in a row, lock for 15 minutes and
 * start the count over. Returns the lock message if this attempt locked it.
 */
export async function recordFailedAttempt(
  householdId: string,
): Promise<string | null> {
  const [row] = await db()`
    update households set
      failed_pin_attempts = case
        when failed_pin_attempts + 1 >= ${MAX_FAILED_ATTEMPTS} then 0
        else failed_pin_attempts + 1 end,
      locked_until = case
        when failed_pin_attempts + 1 >= ${MAX_FAILED_ATTEMPTS}
          then now() + make_interval(mins => ${LOCK_MINUTES})
        else locked_until end
    where id = ${householdId}
    returning locked_until
  `;
  return lockMessage(row?.locked_until);
}

export async function clearFailedAttempts(householdId: string) {
  await db()`
    update households set failed_pin_attempts = 0, locked_until = null
    where id = ${householdId}
  `;
}
