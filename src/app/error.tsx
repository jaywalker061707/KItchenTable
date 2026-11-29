"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error
      ? String((error as Error & { digest?: string }).digest ?? "")
      : "";

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-ghost px-6 py-16 dark:bg-void">
      <main className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-hairline bg-linen p-6 dark:border-hairline-dark dark:bg-plum">
        <h1 className="font-display text-xl text-ink dark:text-ghost">
          That didn&apos;t save
        </h1>
        <p className="text-sm text-muted dark:text-iris">
          Something went wrong talking to the database. Nothing you see here
          is lost. Try again, and if it keeps happening, open{" "}
          <a href="/api/health" className="underline">
            the status page
          </a>{" "}
          to see what&apos;s down.
        </p>
        {digest && (
          <p className="text-xs text-muted dark:text-iris">Code: {digest}</p>
        )}
        <div className="flex gap-3">
          <button
            onClick={() => retry()}
            className="rounded-md bg-signal px-3 py-2 text-sm font-medium text-ghost hover:opacity-90"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-md border border-hairline px-3 py-2 text-sm text-ink dark:border-hairline-dark dark:text-ghost"
          >
            Home
          </Link>
        </div>
      </main>
    </div>
  );
}
