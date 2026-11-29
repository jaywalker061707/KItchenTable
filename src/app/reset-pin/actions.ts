"use server";

import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import {
  MIN_PIN_LENGTH,
  clearFailedAttempts,
  generateRecoveryCode,
  lockMessage,
  normalizeRecoveryCode,
  recordFailedAttempt,
} from "@/lib/auth/pin";

export type ResetPinState = { error?: string; newCode?: string };

/**
 * Forgot PIN: the household's recovery code sets a new PIN. The code is
 * used up, and a fresh one is shown in its place. Wrong codes count
 * toward the same 5-tries lockout as wrong PINs.
 */
export async function resetPinAction(
  _prev: ResetPinState,
  formData: FormData,
): Promise<ResetPinState> {
  const householdId = String(formData.get("householdId") ?? "");
  const code = normalizeRecoveryCode(String(formData.get("code") ?? ""));
  const newPin = String(formData.get("newPin") ?? "").trim();
  const confirmPin = String(formData.get("confirmPin") ?? "").trim();

  if (!isUuid(householdId) || !code) {
    return { error: "Choose your household and enter your recovery code." };
  }
  if (newPin.length < MIN_PIN_LENGTH) {
    return { error: `New PIN must be at least ${MIN_PIN_LENGTH} characters.` };
  }
  if (newPin !== confirmPin) {
    return { error: "The new PINs don't match." };
  }

  const sql = db();
  const [household] = await sql`
    select id, recovery_code_hash, locked_until from households
    where id = ${householdId}
  `;
  if (!household) {
    return { error: "That household wasn't found. Refresh the page." };
  }

  const locked = lockMessage(household.locked_until);
  if (locked) return { error: locked };

  if (!household.recovery_code_hash) {
    return {
      error:
        "This household has no recovery code yet. If a phone or computer is still signed in, open Household there and change the PIN or make a code.",
    };
  }

  if (!(await bcrypt.compare(code, household.recovery_code_hash))) {
    const nowLocked = await recordFailedAttempt(household.id);
    return { error: nowLocked ?? "That recovery code isn't right." };
  }

  const newCode = generateRecoveryCode();
  const [pinHash, codeHash] = await Promise.all([
    bcrypt.hash(newPin, 10),
    bcrypt.hash(newCode, 10),
  ]);
  await sql`
    update households set pin_hash = ${pinHash}, recovery_code_hash = ${codeHash}
    where id = ${household.id}
  `;
  await clearFailedAttempts(household.id);
  return { newCode };
}
