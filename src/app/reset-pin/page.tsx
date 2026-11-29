import { connection } from "next/server";
import { db } from "@/lib/db";
import { ResetPinForm } from "./reset-pin-form";

export default async function ResetPinPage() {
  await connection();
  const households = (await db()`
    select id, name from households order by lower(name) asc
  `) as { id: string; name: string }[];
  return <ResetPinForm households={households} />;
}
