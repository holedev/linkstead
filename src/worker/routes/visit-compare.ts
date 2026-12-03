import { visitDay } from "../../domain/visit";
import type { DayVisits, SplitDayVisits, Store, VisitScope, VisitSplit } from "../store";

/**
 * What a view of Visits needs to show a difference: the stretch before the one looked at, and the
 * days split by a Link, a Group or a source - the few largest, and the rest together.
 */

/** The stretches a view of Visits offers, in days. Anything else is "since the start". */
const RANGES: ReadonlySet<number> = new Set([7, 30, 90, 365]);
const DAY_MS = 24 * 60 * 60 * 1000;
/** How many values of a split are drawn each on its own; the rest are one "other". */
const SERIES_SHOWN = 5;

/** The splits a Unit's view offers; a Link's leaves out the Link and the Group. */
const UNIT_SPLITS: ReadonlySet<VisitSplit> = new Set(["link", "group", "country", "referrer", "device", "browser"]);
const LINK_SPLITS: ReadonlySet<VisitSplit> = new Set(["country", "referrer", "device", "browser"]);

type Stretch = { since: string; until: string };

/**
 * The stretch asked for - its first day, today being its last - and the stretch of as many days
 * just before it, in the Organization's days. Neither for "since the start".
 */
const stretchOf = (
  asked: string | undefined,
  at: Date,
  timeZone: string
): { since: string | undefined; previous: Stretch | null } => {
  const range = Number(asked);
  if (!RANGES.has(range)) {
    return { previous: null, since: undefined };
  }
  const daysBack = (days: number) => visitDay(new Date(at.getTime() - days * DAY_MS), timeZone);
  return { previous: { since: daysBack(2 * range - 1), until: daysBack(range) }, since: daysBack(range - 1) };
};

type Series = { key: string; label: string; other: boolean; days: DayVisits[] };

/** The few values with the most Visits over the stretch, most first, and the rest as one. */
const seriesOf = (rows: SplitDayVisits[]): Series[] => {
  const totals = new Map<string, { label: string; count: number }>();
  for (const row of rows) {
    const seen = totals.get(row.key);
    totals.set(row.key, { count: (seen?.count ?? 0) + row.count, label: row.label });
  }
  const shown = [...totals]
    .sort(([keyA, a], [keyB, b]) => b.count - a.count || keyA.localeCompare(keyB))
    .slice(0, SERIES_SHOWN);
  const series: Series[] = shown.map(([key, { label }]) => ({ days: [], key, label, other: false }));
  const byKey = new Map(series.map((one) => [one.key, one]));
  const rest = new Map<string, number>();
  for (const row of rows) {
    const one = byKey.get(row.key);
    if (one) {
      one.days.push({ count: row.count, day: row.day });
    } else {
      rest.set(row.day, (rest.get(row.day) ?? 0) + row.count);
    }
  }
  if (rest.size > 0) {
    series.push({ days: [...rest].map(([day, count]) => ({ count, day })), key: "", label: "", other: true });
  }
  return series;
};

const isSplit = (value: string | undefined, allowed: ReadonlySet<VisitSplit>): value is VisitSplit =>
  allowed.has(value as VisitSplit);

/**
 * The comparison for one Link or one Unit: the stretch looked at, the one before it with its days
 * and total, and the days split as asked - none when no split was asked for.
 */
const compareVisits = async (
  store: Store,
  scope: { linkId: number } | { unitId: number },
  asked: { days: string | undefined; by: string | undefined },
  { at, timeZone, splits }: { at: Date; timeZone: string; splits: ReadonlySet<VisitSplit> }
) => {
  const { since, previous } = stretchOf(asked.days, at, timeZone);
  const by = isSplit(asked.by, splits) ? asked.by : null;
  const previousDays = previous
    ? (await store.listVisitDaysBy({ ...scope, ...previous } satisfies VisitScope, null)).map(({ day, count }) => ({
        count,
        day
      }))
    : null;
  return {
    by,
    previous:
      previous && previousDays
        ? { ...previous, days: previousDays, total: previousDays.reduce((sum, day) => sum + day.count, 0) }
        : null,
    series: by ? seriesOf(await store.listVisitDaysBy({ ...scope, since }, by)) : [],
    since: since ?? null,
    today: visitDay(at, timeZone)
  };
};

export { compareVisits, LINK_SPLITS, RANGES, stretchOf, UNIT_SPLITS };
