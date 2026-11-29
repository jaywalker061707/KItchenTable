"use server";

import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { emailIsConfigured, maskEmail, sendEmail } from "@/lib/email";
import {
  RESET_LINK_MINUTES,
  createResetToken,
  siteUrl,
} from "@/lib/auth/reset-tokens";

export type ForgotPinState = { error?: string; sentTo?: string };

export async function requestPinResetAction(
  _prev: ForgotPinState,
  formData: FormData,
): Promise<ForgotPinState> {
  const householdId = String(formData.get("householdId") ?? "");
  if (!isUuid(householdId)) return { error: "Choose your household." };

  if (!emailIsConfigured()) {
    return { error: "Email reset isn't switched on for this site yet." };
  }

  const [household] = await db()`
    select id, name, email from households where id = ${householdId}
  `;
  if (!household) return { error: "That household wasn't found. Refresh the page." };
  if (!household.email) {
    return {
      error:
        "This household has no email on file. If a phone or computer is still signed in, add one under Household there.",
    };
  }

  const token = await createResetToken(household.id);
  if (!token) {
    return {
      error:
        "A few reset emails were already sent in the last hour. Check your inbox and spam folder, or try again later.",
    };
  }

  const link = `${await siteUrl()}/reset-pin?token=${token}`;
  try {
    await sendEmail({
      to: household.email,
      subject: "Reset your Kitchen Table PIN",
      text: `Someone asked to reset the PIN for "${household.name}" on Kitchen Table.\n\nSet a new PIN here (the link works once, for ${RESET_LINK_MINUTES} minutes):\n${link}\n\nIf this wasn't you, ignore this email. Your PIN hasn't changed.`,
      html: `<p>Someone asked to reset the PIN for <strong>${escapeHtml(household.name)}</strong> on Kitchen Table.</p><p><a href="${link}">Set a new PIN</a> (the link works once, for ${RESET_LINK_MINUTES} minutes).</p><p>If this wasn't you, ignore this email. Your PIN hasn't changed.</p>`,
    });
  } catch (error) {
    console.error("pin reset email failed", error);
    return { error: "The email couldn't be sent. Try again in a few minutes." };
  }

  return { sentTo: maskEmail(household.email) };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
