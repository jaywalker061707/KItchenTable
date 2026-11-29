"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/auth/require-session";

type Step = { text: string; done: boolean };

export async function createBatchAction(formData: FormData) {
  const session = await requireMember();
  const name = String(formData.get("name") ?? "").trim();
  const steps: Step[] = String(formData.get("steps") ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((text) => ({ text, done: false }));

  if (!name) return;

  await db()`
    insert into prep_batches (household_id, name, steps)
    values (${session.householdId}, ${name}, ${JSON.stringify(steps)}::jsonb)
  `;
  revalidatePath("/prep");
}

export async function toggleStepAction(batchId: string, stepIndex: number) {
  const session = await requireMember();
  if (!isUuid(batchId)) return;
  const sql = db();
  const [batch] = await sql`
    select steps from prep_batches
    where id = ${batchId} and household_id = ${session.householdId}
  `;
  if (!batch) return;

  const steps = (batch.steps as Step[]).map((step, index) =>
    index === stepIndex ? { ...step, done: !step.done } : step,
  );

  await sql`
    update prep_batches set steps = ${JSON.stringify(steps)}::jsonb
    where id = ${batchId} and household_id = ${session.householdId}
  `;
  revalidatePath("/prep");
}

export async function finishBatchAction(formData: FormData) {
  const session = await requireMember();
  const batchId = String(formData.get("batchId") ?? "");
  const packs = Number.parseInt(
    String(formData.get("packsProduced") ?? "").trim(),
    10,
  );

  if (!isUuid(batchId) || !Number.isFinite(packs) || packs <= 0) return;

  const sql = db();
  const [batch] = await sql`
    select name from prep_batches
    where id = ${batchId} and household_id = ${session.householdId}
      and completed_at is null
  `;
  if (!batch) return;

  // Feed the finished batch into the freezer, matching an existing item
  // by name (case-insensitive, exact) if there is one, rather than
  // creating a duplicate entry. All in one transaction so a failure
  // can't mark the batch done without adding the packs.
  const [existing] = await sql`
    select id from freezer_items
    where household_id = ${session.householdId} and lower(name) = lower(${batch.name})
    limit 1
  `;

  await sql.transaction([
    sql`
      update prep_batches set packs_produced = ${packs}, completed_at = now()
      where id = ${batchId} and household_id = ${session.householdId}
    `,
    existing
      ? sql`
          update freezer_items
          set quantity = quantity + ${packs}, updated_at = now()
          where id = ${existing.id} and household_id = ${session.householdId}
        `
      : sql`
          insert into freezer_items (household_id, name, label, quantity)
          values (${session.householdId}, ${batch.name}, 'prepared', ${packs})
        `,
  ]);

  revalidatePath("/prep");
  revalidatePath("/freezer");
  revalidatePath("/");
}

export async function deleteBatchAction(batchId: string) {
  const session = await requireMember();
  if (!isUuid(batchId)) return;
  await db()`
    delete from prep_batches
    where id = ${batchId} and household_id = ${session.householdId}
  `;
  revalidatePath("/prep");
}
