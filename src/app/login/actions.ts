"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth/session";
import { isUuid } from "@/lib/ids";
import {
  clearFailedAttempts,
  lockMessage,
  recordFailedAttempt,
} from "@/lib/auth/pin";

export type LoginState = { error?: string };

export async function loginAction(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const householdId = String(formData.get("householdId") ?? "");
  const pin = String(formData.get("pin") ?? "").trim();

  if (!isUuid(householdId) || !pin) {
    return { error: "Choose your household and enter your PIN." };
  }

  const [household] = await db()`
    select id, name, pin_hash, locked_until from households
    where id = ${householdId}
  `;
  if (!household) {
    return {
      error: "That household wasn't found. Refresh the page and pick again.",
    };
  }

  const locked = lockMessage(household.locked_until);
  if (locked) return { error: locked };

  if (!(await bcrypt.compare(pin, household.pin_hash))) {
    const nowLocked = await recordFailedAttempt(household.id);
    return { error: nowLocked ?? "Wrong PIN. Try again." };
  }

  await clearFailedAttempts(household.id);
  await setSessionCookie({
    householdId: household.id,
    householdName: household.name,
  });
  redirect("/select-member");
}
