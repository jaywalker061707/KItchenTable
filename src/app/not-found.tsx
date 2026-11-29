import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-ghost px-6 py-16 dark:bg-void">
      <main className="flex w-full max-w-sm flex-col gap-3 rounded-xl border border-hairline bg-linen p-6 dark:border-hairline-dark dark:bg-plum">
        <h1 className="font-display text-xl text-ink dark:text-ghost">
          Nothing here
        </h1>
        <p className="text-sm text-muted dark:text-iris">
          That page doesn&apos;t exist, maybe an old link.
        </p>
        <Link href="/" className="text-sm text-signal underline">
          Back to the week
        </Link>
      </main>
    </div>
  );
}
