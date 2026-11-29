import Link from "next/link";
import { requireMember } from "@/lib/auth/require-session";
import { HouseholdHeader } from "@/components/household-header";
import {
  addDays,
  formatDayLabel,
  formatISODate,
  formatShortDay,
  isISODate,
  parseISODate,
  weekAnchor,
} from "@/lib/dates";
import {
  getHouseholdToday,
  getPlanEntries,
  mealLabel,
  type PlanEntry,
} from "@/lib/week";
import { swapDaysAction, togglePulledAction } from "./day/actions";
import { db } from "@/lib/db";

const modules = [
  {
    href: "/groceries",
    title: "Groceries",
    description: "One shared list, grouped by store.",
  },
  {
    href: "/freezer",
    title: "Freezer",
    description: "What's on hand, ready to pull.",
  },
  {
    href: "/prep",
    title: "Meal Prep",
    description: "Turn a batch into counted freezer packs.",
  },
  {
    href: "/recipes",
    title: "Recipes",
    description: "The shared recipe library.",
  },
];

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ start?: string }>;
}) {
  const session = await requireMember();
  const { start } = await searchParams;
  const todayStr = await getHouseholdToday(session.householdId);

  // A bad ?start= (typo, old bookmark) falls back to this week instead of
  // crashing the page.
  const anchor = weekAnchor(parseISODate(isISODate(start) ? start : todayStr));
  const days = Array.from({ length: 9 }, (_, i) => addDays(anchor, i));
  const rangeStart = formatISODate(days[0]);
  const rangeEnd = formatISODate(days[days.length - 1]);

  const tomorrowStr = formatISODate(addDays(parseISODate(todayStr), 1));
  const entries = await getPlanEntries(
    session.householdId,
    // Always include today and tomorrow so the freezer reminder shows
    // even while browsing another week.
    [rangeStart, todayStr].sort()[0],
    [rangeEnd, tomorrowStr].sort()[1],
  );

  // Freezer reminders: tomorrow's dinner (pull it tonight to thaw) and
  // tonight's dinner if it still hasn't been pulled.
  const reminders = [
    { entry: entries.get(todayStr), when: "Tonight's dinner" },
    { entry: entries.get(tomorrowStr), when: "Pull tonight for tomorrow" },
  ].filter(
    (r): r is { entry: PlanEntry; when: string } =>
      !!r.entry?.freezer_item_id && !!r.entry.freezer_item_name,
  );

  const [household] = await db()`
    select (recovery_code_hash is not null) as has_code
    from households where id = ${session.householdId}
  `;

  const prevStart = formatISODate(addDays(anchor, -7));
  const nextStart = formatISODate(addDays(anchor, 7));
  const isCurrentWeek =
    formatISODate(weekAnchor(parseISODate(todayStr))) === rangeStart;
  const returnTo = `/?start=${rangeStart}`;

  return (
    <div className="flex flex-1 flex-col items-center bg-ghost px-4 py-10 sm:px-6 sm:py-16 dark:bg-void">
      <main className="flex w-full max-w-4xl flex-col gap-8">
        <HouseholdHeader
          householdName={session.householdName}
          memberName={session.memberName}
        />

        {!household?.has_code && (
          <Link
            href="/household/members#pin"
            className="rounded-xl border border-hairline px-4 py-3 text-sm text-ink hover:border-signal dark:border-hairline-dark dark:text-ghost"
          >
            Set up a forgot-PIN recovery code, so a forgotten PIN never
            locks you out &rarr;
          </Link>
        )}

        {reminders.length > 0 && (
          <section className="flex flex-col gap-2 rounded-xl border border-signal bg-linen p-4 dark:bg-plum">
            <h2 className="text-sm font-medium text-ink dark:text-ghost">
              From the freezer
            </h2>
            {reminders.map(({ entry, when }) => {
              const pulled = !!entry.freezer_pulled_at;
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex flex-col">
                    <span
                      className={`text-sm ${pulled ? "text-muted line-through dark:text-iris" : "text-ink dark:text-ghost"}`}
                    >
                      {entry.freezer_item_name}
                    </span>
                    <span className="text-xs text-muted dark:text-iris">
                      {when}
                      {entry.freezer_item_quantity !== null &&
                        ` · ${entry.freezer_item_quantity} left in freezer`}
                    </span>
                  </div>
                  <form action={togglePulledAction.bind(null, entry.id)}>
                    <button
                      type="submit"
                      className={
                        pulled
                          ? "rounded-md border border-hairline px-3 py-1.5 text-xs text-muted dark:border-hairline-dark dark:text-iris"
                          : "rounded-md bg-signal px-3 py-1.5 text-xs font-medium text-ghost hover:opacity-90"
                      }
                    >
                      {pulled ? "Pulled ✓ (undo)" : "I pulled it"}
                    </button>
                  </form>
                </div>
              );
            })}
          </section>
        )}

        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col">
              <h1 className="font-display text-2xl text-ink dark:text-ghost">
                {isCurrentWeek ? "This week" : "Week of"}
              </h1>
              <span className="text-xs text-muted dark:text-iris">
                {formatDayLabel(days[0])} &ndash;{" "}
                {formatDayLabel(days[days.length - 1])}
              </span>
            </div>
            <div className="flex gap-4 text-sm">
              <Link
                href={`/?start=${prevStart}`}
                className="text-muted hover:text-ink dark:text-iris dark:hover:text-ghost"
              >
                &larr; Prev
              </Link>
              {!isCurrentWeek && (
                <Link
                  href="/"
                  className="text-muted hover:text-ink dark:text-iris dark:hover:text-ghost"
                >
                  Today
                </Link>
              )}
              <Link
                href={`/?start=${nextStart}`}
                className="text-muted hover:text-ink dark:text-iris dark:hover:text-ghost"
              >
                Next &rarr;
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {days.map((date) => {
              const dateStr = formatISODate(date);
              const entry = entries.get(dateStr);
              const label = mealLabel(entry);
              const isToday = dateStr === todayStr;
              const isPast = dateStr < todayStr;
              const nextEntry = entries.get(formatISODate(addDays(date, 1)));
              const pullTonight =
                nextEntry?.freezer_item_name && !nextEntry.freezer_pulled_at
                  ? nextEntry.freezer_item_name
                  : null;
              const { weekday, day } = formatShortDay(date);

              return (
                <Link
                  key={dateStr}
                  href={`/day/${dateStr}`}
                  className={`flex min-h-32 flex-col gap-1 rounded-xl border p-3 transition-colors hover:border-signal ${
                    isToday
                      ? "border-signal bg-linen dark:bg-plum"
                      : "border-hairline bg-linen dark:border-hairline-dark dark:bg-plum"
                  } ${isPast ? "opacity-60" : ""}`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-ink dark:text-ghost">
                      {weekday}
                    </span>
                    <span className="text-xs text-muted dark:text-iris">
                      {isToday ? "Today" : day}
                    </span>
                  </div>
                  <span
                    className={`text-sm ${label ? "text-ink dark:text-ghost" : "italic text-muted dark:text-iris"}`}
                  >
                    {label ?? "Open night"}
                  </span>
                  {entry?.note && (
                    <span className="text-xs text-muted dark:text-iris">
                      {entry.note}
                    </span>
                  )}
                  <div className="mt-auto flex flex-col gap-1 pt-1">
                    {entry?.freezer_item_name && (
                      <span className="text-xs text-signal dark:text-iris">
                        From freezer
                        {entry.freezer_pulled_at ? " · pulled" : ""}
                      </span>
                    )}
                    {pullTonight && !isPast && (
                      <span className="rounded bg-signal/15 px-1.5 py-0.5 text-xs text-ink dark:text-ghost">
                        Pull tonight: {pullTonight}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>

          <form
            action={swapDaysAction}
            className="flex flex-wrap items-center gap-2 text-sm text-muted dark:text-iris"
          >
            <input type="hidden" name="returnTo" value={returnTo} />
            <span>Swap</span>
            <DaySelect name="dayA" days={days} entries={entries} />
            <span>with</span>
            <DaySelect
              name="dayB"
              days={days}
              entries={entries}
              defaultIndex={1}
            />
            <button
              type="submit"
              className="rounded-md border border-hairline px-3 py-1.5 text-ink hover:border-signal dark:border-hairline-dark dark:text-ghost"
            >
              Swap
            </button>
          </form>
        </section>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {modules.map((mod) => (
            <Link
              key={mod.href}
              href={mod.href}
              className="flex flex-col gap-1 rounded-xl border border-hairline bg-linen p-4 transition-colors hover:border-signal dark:border-hairline-dark dark:bg-plum dark:hover:border-signal"
            >
              <span className="font-medium text-ink dark:text-ghost">
                {mod.title}
              </span>
              <span className="text-sm text-muted dark:text-iris">
                {mod.description}
              </span>
            </Link>
          ))}
        </section>
      </main>
    </div>
  );
}

function DaySelect({
  name,
  days,
  entries,
  defaultIndex = 0,
}: {
  name: string;
  days: Date[];
  entries: Map<string, PlanEntry>;
  defaultIndex?: number;
}) {
  return (
    <select
      name={name}
      defaultValue={formatISODate(days[defaultIndex])}
      className="max-w-[45vw] rounded-md border border-hairline bg-transparent px-2 py-1.5 text-ink dark:border-hairline-dark dark:bg-plum dark:text-ghost"
    >
      {days.map((date) => {
        const dateStr = formatISODate(date);
        const { weekday, day } = formatShortDay(date);
        const label = mealLabel(entries.get(dateStr)) ?? "open";
        return (
          <option key={dateStr} value={dateStr}>
            {weekday} {day} · {label}
          </option>
        );
      })}
    </select>
  );
}
