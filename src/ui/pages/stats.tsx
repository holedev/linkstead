import type { ReactNode } from "react";
import { Link as RouterLink, useSearchParams } from "react-router";
import { Card, ErrorText, formatNumber } from "@/components/app";
import { api, type UnitVisits, type VisitSplit } from "../api";
import { text } from "../i18n";
import { organization } from "../organization";
import { useSession } from "../session";
import { useLoaded } from "../use-loaded";
import { HourlyVisitsChart } from "./hourly-visits";
import { VisitSources } from "./visit-sources";
import {
  ChangeNote,
  CompareChart,
  daysBetween,
  formatDay,
  type RangeDays,
  RangePicker,
  rangeParam,
  readRange,
  readSplit,
  SplitPicker,
  stretchDays,
  UNIT_SPLITS
} from "./visits-compare";

/**
 * A Unit's Visits at a glance - the first screen after signing in: how many over a stretch of
 * days and how that compares with the stretch before, how they spread over the days, split by
 * Link, Group or source, which Links were opened most, and where the openings came from.
 * Estimates, and said to be.
 */

const t = text().stats;

/** Past this many days the chart shows months. */
const MAX_DAYS = 92;

const Tile = ({ label, value, hint, change }: { label: string; value: string; hint?: string; change?: ReactNode }) => (
  <Card>
    <p className='text-muted-foreground text-sm'>{label}</p>
    <p className='mt-1 font-semibold text-3xl tabular-nums tracking-tight'>{value}</p>
    {hint && <p className='mt-1 text-muted-foreground text-xs'>{hint}</p>}
    {change}
  </Card>
);

const TopLinks = ({ links }: { links: UnitVisits["topLinks"] }) => {
  const peak = Math.max(1, ...links.map((link) => link.count));
  if (links.length === 0) {
    return <p className='text-muted-foreground text-sm'>{t.noneInRange}</p>;
  }
  return (
    <ol className='space-y-2.5'>
      {links.map((link, index) => (
        <li className='text-sm' key={link.code}>
          <div className='flex items-baseline gap-2'>
            <span className='w-5 shrink-0 text-muted-foreground tabular-nums'>{index + 1}.</span>
            <RouterLink
              className='min-w-0 flex-1 truncate underline-offset-4 hover:underline'
              to={`/links/${encodeURIComponent(link.code)}`}
            >
              {link.name} <span className='font-mono text-muted-foreground text-xs'>/{link.code}</span>
            </RouterLink>
            <span className='shrink-0 tabular-nums'>{formatNumber(link.count)}</span>
          </div>
          <div aria-hidden='true' className='mt-1 ml-7 h-1.5 rounded-full bg-muted'>
            <div className='h-full rounded-full bg-primary' style={{ width: `${(link.count / peak) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
};

const busiestOf = (data: UnitVisits) =>
  data.days.reduce<{ day: string; count: number } | null>(
    (best, day) => (best && best.count >= day.count ? best : day),
    null
  );

/** Visits per day over the stretch, to a tenth. */
const averageOf = (total: number, days: number): number => (days ? Math.round((total / days) * 10) / 10 : 0);

const StatsPage = () => {
  const { unit } = useSession();
  const unitId = unit?.unitId ?? 0;
  const [params, setParams] = useSearchParams();
  const range = readRange(params.get("days"));
  const by = readSplit(params.get("by"), UNIT_SPLITS);
  // Keyed by the range and the split too: another stretch is another answer, not a reload of this one.
  const { data, error } = useLoaded(`${unitId}:${range}:${by}`, () => api.unitVisits(unitId, range, by));
  const busiest = data ? busiestOf(data) : null;
  const first = data?.since ?? data?.days[0]?.day;
  const dayCount = data && first ? daysBetween(first, data.today).length : 0;
  const days = data ? stretchDays(data) : null;
  const previous = data?.previous ?? null;

  /** The stretch and the split live in the address, so a view can be bookmarked and sent. */
  const choose = (next: { days?: RangeDays; by?: VisitSplit | null }) => {
    const query = new URLSearchParams();
    const daysParam = rangeParam(next.days === undefined ? range : next.days);
    const byParam = next.by === undefined ? by : next.by;
    if (daysParam) {
      query.set("days", daysParam);
    }
    if (byParam) {
      query.set("by", byParam);
    }
    setParams(query);
  };

  return (
    <>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div>
          <h1 className='font-bold text-2xl tracking-tight'>{t.title}</h1>
          <p className='text-muted-foreground text-sm'>{t.subtitle(unit?.unitName ?? "")}</p>
        </div>
        <RangePicker onChange={(next) => choose({ days: next })} value={range} />
      </div>

      <ErrorText>{error}</ErrorText>
      {!(data || error) && <p className='text-muted-foreground'>{text().common.loading}</p>}

      {data && (
        <>
          <div className='grid gap-3 sm:grid-cols-3'>
            <Tile
              change={<ChangeNote before={previous?.total ?? null} days={days} now={data.total} />}
              hint={data.since ? t.sinceUntilToday(formatDay(data.since)) : t.sinceFirstLink}
              label={t.total}
              value={formatNumber(data.total)}
            />
            <Tile label={t.average} value={formatNumber(averageOf(data.total, dayCount))} />
            <Tile
              hint={busiest ? formatDay(busiest.day) : undefined}
              label={t.busiest}
              value={busiest ? formatNumber(busiest.count) : "0"}
            />
          </div>

          <Card>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <h2 className='font-medium'>{dayCount > MAX_DAYS ? t.byMonth : t.byDay}</h2>
              <SplitPicker offered={UNIT_SPLITS} onChange={(next) => choose({ by: next })} value={by} />
            </div>
            <div className='mt-3'>
              <CompareChart data={data} />
            </div>
          </Card>

          <div className='grid gap-4'>
            <Card>
              <h2 className='mb-3 font-medium'>{t.topLinks}</h2>
              <TopLinks links={data.topLinks} />
            </Card>
            <Card>
              <h2 className='mb-3 font-medium'>{t.sources}</h2>
              <VisitSources visits={data} />
            </Card>
            {organization().hourlyVisits && (
              <Card>
                <HourlyVisitsChart load={(hours) => api.unitVisitHours(unitId, hours)} stamp={String(unitId)} />
              </Card>
            )}
          </div>
        </>
      )}
    </>
  );
};

export { StatsPage };
