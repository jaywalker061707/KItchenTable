"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth/require-session";
import {
  MIN_PIN_LENGTH,
  clearFailedAttempts,
  generateRecoveryCode,
  lockMessage,
  recordFailedAttempt,
} from "@/lib/auth/pin";

export type ChangePinState = { error?: string; done?: boolean };

/** Change the household PIN. Needs the current PIN (wrong tries count toward the lockout). */
export async function changePinAction(
  _prev: ChangePinState,
  formData: FormData,
): Promise<ChangePinState> {
  const session = await requireSession();
  const currentPin = String(formData.get("currentPin") ?? "").trim();
  const newPin = String(formData.get("newPin") ?? "").trim();
  const confirmPin = String(formData.get("confirmPin") ?? "").trim();

  if (newPin.length < MIN_PIN_LENGTH) {
    return { error: `New PIN must be at least ${MIN_PIN_LENGTH} characters.` };
  }
  if (newPin !== confirmPin) {
    return { error: "The new PINs don't match." };
  }

  const sql = db();
  const [household] = await sql`
    select id, pin_hash, locked_until from households where id = ${session.householdId}
  `;
  const locked = lockMessage(household.locked_until);
  if (locked) return { error: locked };

  if (!(await bcrypt.compare(currentPin, household.pin_hash))) {
    const nowLocked = await recordFailedAttempt(household.id);
    return { error: nowLocked ?? "Current PIN is wrong." };
  }

  const pinHash = await bcrypt.hash(newPin, 10);
  await sql`update households set pin_hash = ${pinHash} where id = ${household.id}`;
  await clearFailedAttempts(household.id);
  return { done: true };
}

export type RecoveryCodeState = { code?: string };

/**
 * Make a new forgot-PIN recovery code (replacing any old one) and show it
 * once. Being signed in is enough: anyone on a signed-in device already
 * has full access, and this is the way back in if the PIN is forgotten
 * while some device is still signed in.
 */
export async function createRecoveryCodeAction(): Promise<RecoveryCodeState> {
  const session = await requireSession();
  const code = generateRecoveryCode();
  const codeHash = await bcrypt.hash(code, 10);
  await db()`
    update households set recovery_code_hash = ${codeHash}
    where id = ${session.householdId}
  `;
  revalidatePath("/");
  return { code };
}
