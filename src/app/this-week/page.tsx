import { redirect } from "next/navigation";

// The week now lives on the home screen. Keep old links and bookmarks working.
export default async function ThisWeekPage({
  searchParams,
}: {
  searchParams: Promise<{ start?: string }>;
}) {
  const { start } = await searchParams;
  redirect(start ? `/?start=${encodeURIComponent(start)}` : "/");
}
