import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/lib/db";

export const RESET_LINK_MINUTES = 30;
/** At most this many reset emails per household per hour. */
export const MAX_RESET_EMAILS_PER_HOUR = 3;

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Makes a new single-use reset token for a household, or returns null if
 * it has already had too many reset emails this hour.
 */
export async function createResetToken(
  householdId: string,
): Promise<string | null> {
  const sql = db();
  const [{ recent }] = await sql`
    select count(*)::int as recent from pin_reset_tokens
    where household_id = ${householdId}
      and created_at > now() - interval '1 hour'
  `;
  if (recent >= MAX_RESET_EMAILS_PER_HOUR) return null;

  const token = randomBytes(32).toString("base64url");
  await sql`
    insert into pin_reset_tokens (household_id, token_hash, expires_at)
    values (
      ${householdId}, ${hashToken(token)},
      now() + make_interval(mins => ${RESET_LINK_MINUTES})
    )
  `;
  return token;
}

/** The household a still-valid (unused, unexpired) token belongs to, or null. */
export async function findValidResetToken(
  token: string,
): Promise<{ id: string; householdId: string } | null> {
  if (!token || token.length > 100) return null;
  const [row] = await db()`
    select id, household_id from pin_reset_tokens
    where token_hash = ${hashToken(token)}
      and used_at is null and expires_at > now()
  `;
  return row ? { id: row.id, householdId: row.household_id } : null;
}

/** Marks every outstanding reset link for the household as used. */
export async function expireResetTokens(householdId: string) {
  await db()`
    update pin_reset_tokens set used_at = now()
    where household_id = ${householdId} and used_at is null
  `;
}

/** The site's own address, for links in emails. */
export async function siteUrl(): Promise<string> {
  // Set automatically by Vercel to the production domain. Using it (rather
  // than the request's Host header) means a forged request can't make the
  // email link point somewhere else.
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (production) return `https://${production}`;
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
