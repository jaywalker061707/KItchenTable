import Link from "next/link";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { findValidResetToken } from "@/lib/auth/reset-tokens";
import { ResetPinForm } from "./reset-pin-form";

export default async function ResetPinPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  await connection();
  const { token = "" } = await searchParams;
  const valid = await findValidResetToken(token);

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-ghost px-6 py-16 dark:bg-void">
      <div className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-hairline bg-linen p-6 dark:border-hairline-dark dark:bg-plum">
        <Logo />
        <h1 className="font-display text-xl text-ink dark:text-ghost">
          Set a new PIN
        </h1>
        {valid ? (
          <ResetPinForm token={token} />
        ) : (
          <>
            <p className="text-sm text-muted dark:text-iris">
              This link has expired or was already used.
            </p>
            <Link
              href="/forgot-pin"
              className="rounded-md bg-signal px-3 py-2 text-center text-sm font-medium text-ghost hover:opacity-90"
            >
              Send a new link
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
