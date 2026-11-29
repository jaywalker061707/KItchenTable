"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth/session";
import { MIN_PIN_LENGTH } from "@/lib/auth/pin";

export type SignupState = { error?: string };

const POSTGRES_UNIQUE_VIOLATION = "23505";

function resolveTimezone(candidate: string): string {
  try {
    if (candidate && Intl.supportedValuesOf("timeZone").includes(candidate)) {
      return candidate;
    }
  } catch {
    // Intl.supportedValuesOf unsupported in this runtime — fall through.
  }
  return "UTC";
}

export async function signupAction(
  _prevState: SignupState,
  formData: FormData,
): Promise<SignupState> {
  const householdName = String(formData.get("householdName") ?? "").trim();
  const memberName = String(formData.get("memberName") ?? "").trim();
  const pin = String(formData.get("pin") ?? "").trim();
  const confirmPin = String(formData.get("confirmPin") ?? "").trim();
  const timezone = resolveTimezone(
    String(formData.get("timezone") ?? "").trim(),
  );
  const additionalNames = formData
    .getAll("additionalMemberName")
    .map((value) => String(value).trim())
    .filter((name) => name.length > 0);

  if (!householdName || !memberName || !pin) {
    return { error: "Enter your name, a household name, and a PIN." };
  }
  if (pin.length < MIN_PIN_LENGTH) {
    return { error: `PIN must be at least ${MIN_PIN_LENGTH} characters.` };
  }
  if (pin !== confirmPin) {
    return { error: "PINs don't match." };
  }

  const sql = db();
  const pinHash = await bcrypt.hash(pin, 10);

  let household: { id: string; name: string };
  try {
    [household] = (await sql`
      insert into households (name, pin_hash, timezone)
      values (${householdName}, ${pinHash}, ${timezone})
      returning id, name
    `) as { id: string; name: string }[];
  } catch (error) {
    if ((error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION) {
      return { error: "That household name is already taken." };
    }
    console.error("signup: household insert failed", error);
    return { error: "Something went wrong creating the household." };
  }

  let creatorId: string;
  try {
    const [creator] = await sql`
      insert into household_members (household_id, display_name)
      values (${household.id}, ${memberName})
      returning id
    `;
    creatorId = creator.id;
    for (const name of additionalNames) {
      await sql`
        insert into household_members (household_id, display_name)
        values (${household.id}, ${name})
      `;
    }
  } catch (error) {
    console.error("signup: member insert failed", error);
    return { error: "Something went wrong adding household members." };
  }

  await setSessionCookie({
    householdId: household.id,
    householdName: household.name,
    memberId: creatorId,
    memberName,
  });
  redirect("/add-email");
}
