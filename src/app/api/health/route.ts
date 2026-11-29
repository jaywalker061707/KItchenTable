import { db } from "@/lib/db";

/**
 * Quick "is everything OK?" check: open /api/health in a browser.
 * Returns 200 with database "ok", or 503 with what went wrong.
 */
export async function GET() {
  try {
    const sql = db();
    const [row] = await sql`select count(*)::int as households from households`;
    return Response.json(
      { ok: true, database: "ok", households: row.households },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("health check failed", error);
    return Response.json(
      {
        ok: false,
        database: "unreachable",
        hint: "Check the Neon database in Vercel > Storage, and that DATABASE_URL is set.",
      },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
