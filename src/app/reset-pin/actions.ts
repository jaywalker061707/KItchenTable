"use server";

import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { MIN_PIN_LENGTH, clearFailedAttempts } from "@/lib/auth/pin";
import { findValidResetToken, expireResetTokens } from "@/lib/auth/reset-tokens";

export type ResetPinState = { error?: string; done?: boolean };

export async function resetPinAction(
  token: string,
  _prev: ResetPinState,
  formData: FormData,
): Promise<ResetPinState> {
  const newPin = String(formData.get("newPin") ?? "").trim();
  const confirmPin = String(formData.get("confirmPin") ?? "").trim();

  if (newPin.length < MIN_PIN_LENGTH) {
    return { error: `PIN must be at least ${MIN_PIN_LENGTH} characters.` };
  }
  if (newPin !== confirmPin) return { error: "The PINs don't match." };

  const valid = await findValidResetToken(token);
  if (!valid) {
    return { error: "This link has expired or was already used. Ask for a new one." };
  }

  const pinHash = await bcrypt.hash(newPin, 10);
  await db()`update households set pin_hash = ${pinHash} where id = ${valid.householdId}`;
  await expireResetTokens(valid.householdId);
  await clearFailedAttempts(valid.householdId);
  return { done: true };
}
