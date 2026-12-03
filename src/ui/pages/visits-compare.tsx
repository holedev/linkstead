import { useState } from "react";
import { formatNumber } from "@/components/app";
import { cn } from "@/lib/utils";
import type { ComparedVisits, DayCount, VisitSeries, VisitSplit } from "../api";
import { text } from "../i18n";
import { browserName, countryName, deviceName, siteName } from "./visit-sources";

/**
 * Visits over a stretch, drawn so a difference shows: against the stretch just before, or split by
 * Link, Group or source - the five largest each a line, the rest one dashed grey line. Shared by a
 * Unit's view and a Link's own. Estimates, and said to be by the pages that show them.
 */

const t = text().stats;

type RangeDays = 7 | 30 | 90 | 365 | null;

const RANGES: { days: RangeDays; label: string }[] = [
  { days: 7, label: t.rangeDays(7) },
  { days: 30, label: t.rangeDays(30) },
  { days: 90, label: t.rangeDays(90) },
  { days: 365, label: t.oneYear },
  { days: null, label: t.allTime }
];

/** The stretch in the address, `?days=`: 30 unless another was chosen, `all` for since the start. */
const readRange = (raw: string | null): RangeDays => {
  if (raw === "all") {
    return null;
  }
  const days = Number(raw);
  return RANGES.find((range) => range.days === days)?.days ?? 30;
};

/** `?days=` for a stretch; nothing for the default. */
const rangeParam = (days: RangeDays): string | null => {
  if (days === 30) {
    return null;
  }
  return days === null ? "all" : String(days);
};

const UNIT_SPLITS: (VisitSplit | null)[] = [null, "link", "group", "country", "referrer", "device", "browser"];
const LINK_SPLITS: (VisitSplit | null)[] = [null, "country", "referrer", "device", "browser"];

/** The split in the address, `?by=`, if it is one this view offers. */
const readSplit = (raw: string | null, offered: (VisitSplit | null)[]): VisitSplit | null =>
  offered.find((split) => split !== null && split === raw) ?? null;

const DAY_MS = 24 * 60 * 60 * 1000;
/** Past this many days a mark per day is too thin to read, and the chart shows months. */
const MAX_DAYS = 92;

const formatDay = (day: string): string => day.split("-").reverse().join("/");

/** Every day from `first` to `last`, `yyyy-mm-dd`, so a day nobody opened anything shows as 0. */
const daysBetween = (first: string, last: string): string[] => {
  const out: string[] = [];
  for (let at = Date.parse(`${first}T00:00:00Z`); at <= Date.parse(`${last}T00:00:00Z`); at += DAY_MS) {
    out.push(new Date(at).toISOString().slice(0, 10));
  }
  return out;
};

const shiftDay = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

type Bucket = { key: string; label: string };
type Axis = { buckets: Bucket[]; unit: "day" | "month"; keyOf: (day: string) => string };

/** The first day anything was counted, among the days and every line. */
const firstDayOf = (data: ComparedVisits): string | undefined =>
  [...data.days, ...data.series.flatMap((series) => series.days)].map((day) => day.day).sort()[0];

/** One mark per day from the start of the stretch to today, or per month when that is too many. */
const axisOf = (data: ComparedVisits): Axis => {
  const first = data.since ?? firstDayOf(data);
  if (!first) {
    return { buckets: [], keyOf: (day) => day, unit: "day" };
  }
  const days = daysBetween(first, data.today);
  if (days.length <= MAX_DAYS) {
    return { buckets: days.map((day) => ({ key: day, label: formatDay(day) })), keyOf: (day) => day, unit: "day" };
  }
  const months = [...new Set(days.map((day) => day.slice(0, 7)))];
  return {
    buckets: months.map((month) => ({ key: month, label: t.month(month.slice(5), month.slice(0, 4)) })),
    keyOf: (day) => day.slice(0, 7),
    unit: "month"
  };
};

/** Counts per mark, each day moved on by `shift` days first: the stretch before laid under this one. */
const countsOf = (days: DayCount[], keyOf: (day: string) => string, shift = 0): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const { day, count } of days) {
    const key = keyOf(shiftDay(day, shift));
    counts.set(key, (counts.get(key) ?? 0) + count);
  }
  return counts;
};

/** How many days the stretch looked at has, today included; null for since the start. */
const stretchDays = (data: ComparedVisits): number | null =>
  data.since ? daysBetween(data.since, data.today).length : null;

/** A line's name, in the words of what it was split by. */
const seriesName = (series: VisitSeries, by: VisitSplit | null): string => {
  if (series.other) {
    return t.other;
  }
  switch (by) {
    case "group":
      return series.label || t.noGroup;
    case "country":
      return countryName(series.key);
    case "referrer":
      return siteName(series.key);
    case "device":
      return deviceName(series.key);
    case "browser":
      return browserName(series.key);
    default:
      return series.label || series.key;
  }
};

/** The change from the stretch before, as an arrow and a percentage; nothing without one to compare. */
const ChangeNote = ({ now, before, days }: { now: number; before: number | null; days: number | null }) => {
  if (before === null || days === null || (before === 0 && now > 0)) {
    return null;
  }
  const percent = before === 0 ? 0 : Math.round(((now - before) / before) * 100);
  return (
    <p className='mt-1 text-muted-foreground text-xs tabular-nums'>
      {percent === 0 ? t.changeNone : t.change(formatNumber(Math.abs(percent)), days, percent > 0)}
    </p>
  );
};

/** A row of buttons, one pressed: the stretch, or the split. */
const Segmented = <T,>({
  legend,
  options,
  value,
  onChange
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) => (
  <fieldset className='flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1'>
    <legend className='sr-only'>{legend}</legend>
    {options.map((option) => (
      <button
        aria-pressed={option.value === value}
        className={cn(
          "h-9 rounded-md px-3 font-medium text-sm transition md:h-8",
          option.value === value ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
        )}
        key={option.label}
        onClick={() => onChange(option.value)}
        type='button'
      >
        {option.label}
      </button>
    ))}
  </fieldset>
);

const RangePicker = ({ value, onChange }: { value: RangeDays; onChange: (days: RangeDays) => void }) => (
  <Segmented
    legend={t.range}
    onChange={onChange}
    options={RANGES.map((range) => ({ label: range.label, value: range.days }))}
    value={value}
  />
);

const SplitPicker = ({
  value,
  offered,
  onChange
}: {
  value: VisitSplit | null;
  offered: (VisitSplit | null)[];
  onChange: (split: VisitSplit | null) => void;
}) => (
  <div className='flex flex-wrap items-center gap-2'>
    <span className='text-muted-foreground text-sm'>{t.by}</span>
    <Segmented
      legend={t.by}
      onChange={onChange}
      options={offered.map((split) => ({ label: t.splits[split ?? "none"], value: split }))}
      value={value}
    />
  </div>
);

/** The stretch looked at as bars, the stretch before as a dashed outline behind each. */
const CompareBars = ({ data, axis }: { data: ComparedVisits; axis: Axis }) => {
  const [active, setActive] = useState<Bucket | null>(null);
  const { previous } = data;
  const current = countsOf(data.days, axis.keyOf);
  const shift = previous ? daysBetween(previous.since, previous.until).length : 0;
  const before = previous ? countsOf(previous.days, axis.keyOf, shift) : null;
  const peak = Math.max(1, ...current.values(), ...(before?.values() ?? []));
  const [first] = axis.buckets;
  const last = axis.buckets.at(-1);
  const hoverHint = axis.unit === "day" ? t.hoverDay : t.hoverMonth;
  return (
    <div>
      <p aria-hidden='true' className='min-h-5 text-muted-foreground text-sm'>
        {active ? (
          <>
            {active.label}:{" "}
            <span className='font-medium text-foreground'>{formatNumber(current.get(active.key) ?? 0)}</span> {t.visits}
            {before && <> · {t.previous(formatNumber(before.get(active.key) ?? 0))}</>}
          </>
        ) : (
          hoverHint
        )}
      </p>
      <div
        aria-hidden='true'
        className='mt-3 flex h-48 items-end gap-0.5 border-b'
        onMouseLeave={() => setActive(null)}
      >
        {axis.buckets.map((bucket) => {
          const now = current.get(bucket.key) ?? 0;
          const then = before?.get(bucket.key) ?? 0;
          return (
            <div
              aria-hidden='true'
              className='group relative flex h-full min-w-0 flex-1 items-end'
              key={bucket.key}
              onMouseEnter={() => setActive(bucket)}
            >
              {then > 0 && (
                <div
                  className='absolute inset-x-0 bottom-0 rounded-t-[4px] border border-muted-foreground/50 border-dashed bg-muted-foreground/10'
                  style={{ height: `${(then / peak) * 100}%` }}
                />
              )}
              <div
                className={cn(
                  "relative mx-auto w-3/4 rounded-t-[4px] bg-primary/80 transition-colors group-hover:bg-primary",
                  now === 0 && "bg-transparent"
                )}
                style={{ height: `${(now / peak) * 100}%` }}
              />
            </div>
          );
        })}
      </div>
      <div aria-hidden='true' className='mt-1 flex justify-between text-muted-foreground text-xs'>
        <span>{first?.label}</span>
        <span>{last?.label}</span>
      </div>
      {previous && (
        <ul className='mt-3 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground text-xs'>
          <li className='flex items-center gap-1.5'>
            <span aria-hidden='true' className='size-3 rounded-sm bg-primary/80' />
            {t.thisStretch}
          </li>
          <li className='flex items-center gap-1.5'>
            <span
              aria-hidden='true'
              className='size-3 rounded-sm border border-muted-foreground/50 border-dashed bg-muted-foreground/10'
            />
            {t.previousStretch(formatDay(previous.since), formatDay(previous.until))}
          </li>
        </ul>
      )}
      <table className='sr-only'>
        <caption>{axis.unit === "day" ? t.tableByDay : t.tableByMonth}</caption>
        <tbody>
          {axis.buckets.map((bucket) => (
            <tr key={bucket.key}>
              <th>{bucket.label}</th>
              <td>{current.get(bucket.key) ?? 0}</td>
              {before && <td>{t.previous(String(before.get(bucket.key) ?? 0))}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

type Line = { key: string; name: string; color: string; dashed: boolean; counts: Map<string, number>; total: number };

/** Where a count sits, from the top of the plot, in percent; a little room is left above the peak. */
const heightOf = (count: number, peak: number): number => 100 - (count / peak) * 94;

/**
 * One line per value of the split, the five largest in fixed colours and the rest dashed grey. The
 * legend says each line's total, and the day's figure while the pointer is over the chart.
 */
const CompareLines = ({ data, axis }: { data: ComparedVisits; axis: Axis }) => {
  const [active, setActive] = useState<number | null>(null);
  const lines: Line[] = data.series.map((series, index) => {
    const counts = countsOf(series.days, axis.keyOf);
    return {
      color: series.other ? "var(--series-other)" : `var(--series-${index + 1})`,
      counts,
      dashed: series.other,
      key: series.other ? "\u0000other" : series.key,
      name: seriesName(series, data.by),
      total: [...counts.values()].reduce((sum, count) => sum + count, 0)
    };
  });
  const { buckets } = axis;
  const width = buckets.length;
  const peak = Math.max(1, ...lines.flatMap((line) => [...line.counts.values()]));
  const pointsOf = (line: Line): string => {
    const ys = buckets.map((bucket) => heightOf(line.counts.get(bucket.key) ?? 0, peak));
    // A single mark still draws a line, across its whole width.
    return width === 1 ? `0,${ys[0]} 1,${ys[0]}` : ys.map((y, index) => `${index + 0.5},${y}`).join(" ");
  };
  const at = active === null ? null : buckets[active];
  const [first] = buckets;
  const last = buckets.at(-1);

  return (
    <div>
      <p aria-hidden='true' className='min-h-5 text-muted-foreground text-sm'>
        {at ? <span className='font-medium text-foreground'>{at.label}</span> : t.hoverSplit}
      </p>
      <div aria-hidden='true' className='relative mt-3 h-48 border-b' onMouseLeave={() => setActive(null)}>
        <svg
          aria-hidden='true'
          className='absolute inset-0 h-full w-full overflow-visible'
          preserveAspectRatio='none'
          viewBox={`0 0 ${width} 100`}
        >
          {lines.map((line) => (
            <polyline
              fill='none'
              key={line.key}
              points={pointsOf(line)}
              stroke={line.color}
              strokeDasharray={line.dashed ? "4 3" : undefined}
              strokeLinejoin='round'
              strokeWidth={2}
              vectorEffect='non-scaling-stroke'
            />
          ))}
        </svg>
        {active !== null && (
          <>
            <div className='absolute inset-y-0 w-px bg-border' style={{ left: `${((active + 0.5) / width) * 100}%` }} />
            {lines.map((line) => (
              <span
                className='absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card'
                key={line.key}
                style={{
                  background: line.color,
                  left: `${((active + 0.5) / width) * 100}%`,
                  top: `${heightOf(line.counts.get(buckets[active]?.key ?? "") ?? 0, peak)}%`
                }}
              />
            ))}
          </>
        )}
        <div className='absolute inset-0 flex'>
          {buckets.map((bucket, index) => (
            <div
              aria-hidden='true'
              className='h-full min-w-0 flex-1'
              key={bucket.key}
              onMouseEnter={() => setActive(index)}
            />
          ))}
        </div>
      </div>
      <div aria-hidden='true' className='mt-1 flex justify-between text-muted-foreground text-xs'>
        <span>{first?.label}</span>
        <span>{last?.label}</span>
      </div>
      <ul className='mt-3 grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2'>
        {lines.map((line) => (
          <li className='flex min-w-0 items-center gap-2' key={line.key}>
            <svg aria-hidden='true' className='w-4 shrink-0' height='8' viewBox='0 0 16 8'>
              <line
                stroke={line.color}
                strokeDasharray={line.dashed ? "4 3" : undefined}
                strokeWidth={2.5}
                x1='0'
                x2='16'
                y1='4'
                y2='4'
              />
            </svg>
            <span className='min-w-0 flex-1 truncate'>{line.name}</span>
            <span className='shrink-0 text-muted-foreground tabular-nums'>
              {formatNumber(at ? (line.counts.get(at.key) ?? 0) : line.total)}
            </span>
          </li>
        ))}
      </ul>
      <table className='sr-only'>
        <caption>{t.tableSplit}</caption>
        <thead>
          <tr>
            <th>{axis.unit === "day" ? t.byDay : t.byMonth}</th>
            {lines.map((line) => (
              <th key={line.key}>{line.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket) => (
            <tr key={bucket.key}>
              <th>{bucket.label}</th>
              {lines.map((line) => (
                <td key={line.key}>{line.counts.get(bucket.key) ?? 0}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/** The chart of a stretch: against the one before, or split as asked. */
const CompareChart = ({ data }: { data: ComparedVisits }) => {
  const axis = axisOf(data);
  if (axis.buckets.length === 0) {
    return <p className='text-muted-foreground text-sm'>{t.noVisits}</p>;
  }
  return data.by && data.series.length > 0 ? (
    <CompareLines axis={axis} data={data} />
  ) : (
    <CompareBars axis={axis} data={data} />
  );
};

export {
  ChangeNote,
  CompareChart,
  daysBetween,
  formatDay,
  LINK_SPLITS,
  type RangeDays,
  RangePicker,
  rangeParam,
  readRange,
  readSplit,
  SplitPicker,
  stretchDays,
  UNIT_SPLITS
};
