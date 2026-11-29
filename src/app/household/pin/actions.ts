"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { looksLikeEmail } from "@/lib/email";
import { requireSession } from "@/lib/auth/require-session";
import {
  MIN_PIN_LENGTH,
  clearFailedAttempts,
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

export type EmailState = { error?: string; saved?: boolean };

/** Set (or clear, if blank) the email that forgot-PIN links are sent to. */
export async function setHouseholdEmailAction(
  _prev: EmailState,
  formData: FormData,
): Promise<EmailState> {
  const session = await requireSession();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (formData.get("required") && !email) {
    return { error: "Enter an email, or choose Not now." };
  }
  if (email && !looksLikeEmail(email)) {
    return { error: "That doesn't look like an email address." };
  }
  await db()`
    update households set email = ${email || null}
    where id = ${session.householdId}
  `;
  revalidatePath("/household/members");
  revalidatePath("/");
  return { saved: true };
}

/** The after-sign-in prompt: save the email, then carry on to the week. */
export async function saveEmailAndContinueAction(
  _prev: EmailState,
  formData: FormData,
): Promise<EmailState> {
  const result = await setHouseholdEmailAction(_prev, formData);
  if (result.error) return result;
  redirect("/");
}
