import { connection } from "next/server";
import { db } from "@/lib/db";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  // Build the household list on every visit, so a new household shows up
  // right away instead of being frozen into the page at build time.
  await connection();
  const households = (await db()`
    select id, name from households order by lower(name) asc
  `) as { id: string; name: string }[];

  return <LoginForm households={households} />;
}
