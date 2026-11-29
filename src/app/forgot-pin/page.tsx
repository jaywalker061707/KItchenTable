import { connection } from "next/server";
import { db } from "@/lib/db";
import { ForgotPinForm } from "./forgot-pin-form";

export default async function ForgotPinPage() {
  await connection();
  const households = (await db()`
    select id, name from households order by lower(name) asc
  `) as { id: string; name: string }[];
  return <ForgotPinForm households={households} />;
}
