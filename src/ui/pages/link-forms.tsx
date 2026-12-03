import { FolderIcon, ShieldAlertIcon, ShieldCheckIcon } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import {
  Badge,
  Button,
  ConfirmDialog,
  ErrorText,
  Field,
  formatDate,
  formatDateTime,
  formatNumber,
  Modal
} from "@/components/app";
import { cn } from "@/lib/utils";
import { forwardedTarget } from "../../domain/forwarding";
import { isPermanent, REDIRECT_TYPES, type RedirectType } from "../../domain/redirect";
import { checkTarget } from "../../domain/target";
import { dayIn } from "../../domain/time-zone";
import {
  ApiFailure,
  api,
  type ComparedVisits,
  type HistoryEntry,
  type Link,
  type LinkGroup,
  type VisitSplit,
  type Visits
} from "../api";
import { text } from "../i18n";
import { messageOf } from "../messages";
import { organization } from "../organization";
import { useSession } from "../session";
import { isPast } from "./access-form";
import { HourlyVisitsChart } from "./hourly-visits";
import { VisitSources } from "./visit-sources";
import {
  ChangeNote,
  CompareChart,
  LINK_SPLITS,
  type RangeDays,
  RangePicker,
  rangeParam,
  readRange,
  readSplit,
  SplitPicker,
  stretchDays
} from "./visits-compare";

/**
 * The parts of a Link that both its row in the list and its own page use: its badges, what a
 * visitor meets instead of the Target, and the forms and panels that change or read it.
 */

const RECENT_DAYS = 30;
const t = text().linkForms;
const { common } = text();

/** Numbers as the Organization's language writes them. */
const number = { format: formatNumber };

/** `2027-03-01` as `01/03/2027`, without a trip through a time zone. */
const formatDay = (day: string): string => day.split("-").reverse().join("/");

const authorOf = (by: HistoryEntry["by"]): string => {
  if (!by) {
    return t.byUnknown;
  }
  return by.kind === "account" ? by.email : t.byKey(by.name);
};

const statusText = (entry: Extract<HistoryEntry, { kind: "status" }>): string => {
  if (entry.enabled) {
    return t.statusOn;
  }
  return entry.bySystem ? t.statusOffBySystem : t.statusOff;
};

/** Loads once when its panel opens; `stamp` changes when the Link does, which loads it again. */
const usePanel = <T,>(stamp: string, load: () => Promise<T>) => {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");

  // biome-ignore lint/correctness/useExhaustiveDependencies: `load` is the same call on every render; `stamp` is the reload trigger
  useEffect(() => {
    let current = true;
    setError("");
    load()
      .then((value) => current && setData(value))
      .catch((failure) => current && setError(messageOf(failure)));
    return () => {
      current = false;
    };
  }, [stamp]);

  return { data, error };
};

const entryKey = (entry: HistoryEntry): string => {
  switch (entry.kind) {
    case "target":
      return `${entry.at}-target-${entry.newTarget}`;
    case "redirect":
      return `${entry.at}-redirect-${entry.newType}`;
    case "forwarding":
      return `${entry.at}-forwarding-${entry.enabled}`;
    case "unit":
      return `${entry.at}-unit-${entry.newUnitName}`;
    case "status":
      return `${entry.at}-status-${entry.enabled}`;
    case "safety":
      return `${entry.at}-safety-${entry.change}`;
    case "restored":
      return `${entry.at}-restored-${entry.unitName}`;
    default:
      return `${entry.at}-${entry.kind}`;
  }
};

const EntryText = ({ entry }: { entry: HistoryEntry }) => {
  if (entry.kind === "target") {
    return (
      <p className='break-all'>
        {t.entryTargetFrom} <span className='text-muted-foreground line-through'>{entry.oldTarget}</span> {t.entryTo}{" "}
        <span className='font-medium'>{entry.newTarget}</span>
      </p>
    );
  }
  if (entry.kind === "redirect") {
    return (
      <p>
        {t.entryRedirectFrom} <span className='text-muted-foreground line-through'>{entry.oldType}</span> {t.entryTo}{" "}
        <span className='font-medium'>{t.redirectNames[entry.newType]}</span>
      </p>
    );
  }
  if (entry.kind === "forwarding") {
    return <p>{t.entryForwarding(entry.enabled)}</p>;
  }
  if (entry.kind === "unit") {
    return (
      <p className='break-words'>
        {t.entryMovedFrom} {entry.oldUnitName} {t.entryTo} <span className='font-medium'>{entry.newUnitName}</span>
      </p>
    );
  }
  if (entry.kind === "deleted") {
    return <p className='font-medium text-destructive'>{t.entryDeleted}</p>;
  }
  if (entry.kind === "restored") {
    return <p className='break-words font-medium'>{t.entryRestored(entry.unitName)}</p>;
  }
  if (entry.kind === "safety") {
    return <p className='break-all'>{t.entrySafety[entry.change](entry.target)}</p>;
  }
  return <p>{statusText(entry)}</p>;
};

/** A Link's changes, newest first: when, who, what. */
const HistoryList = ({ entries, createdAt }: { entries: HistoryEntry[]; createdAt: string }) =>
  entries.length === 0 ? (
    <p className='mt-2 text-muted-foreground text-sm'>{t.noChanges(formatDate(createdAt))}</p>
  ) : (
    <ol className='mt-2 space-y-3'>
      {entries.map((entry) => (
        <li className='text-sm' key={entryKey(entry)}>
          <p className='text-muted-foreground text-xs'>
            {formatDateTime(entry.at)} - {authorOf(entry.by)}
          </p>
          <EntryText entry={entry} />
        </li>
      ))}
    </ol>
  );

const HistoryPanel = ({ link }: { link: Link }) => {
  const { data, error } = usePanel(`${link.target}|${link.redirectType}|${link.enabled}|${link.disabledBySystem}`, () =>
    api.history(link.code).then((answer) => answer.history)
  );

  return (
    <div>
      <ErrorText>{error}</ErrorText>
      {!(data || error) && <p className='mt-2 text-muted-foreground text-sm'>{common.loading}</p>}
      {data && <HistoryList createdAt={link.createdAt} entries={data} />}
    </div>
  );
};

/** Today's date on the Organization's calendar, which Visits are counted by. */
const organizationToday = (): string => dayIn(new Date(), organization().timeZone);

/** The `count` days up to and including `last`, oldest first, as `2027-03-01`. */
const daysUpTo = (last: string, count: number): string[] => {
  const end = Date.parse(`${last}T00:00:00Z`);
  return Array.from({ length: count }, (_, index) =>
    new Date(end - (count - 1 - index) * 86_400_000).toISOString().slice(0, 10)
  );
};

/**
 * Visits of the last 30 days as bars, today the darkest. A day nobody opened the Link is an empty
 * slot, not a missing one, so the gaps show. The exact figures are in the list below it.
 */
const VisitsChart = ({ days }: { days: Visits["days"] }) => {
  const counts = new Map(days.map((day) => [day.day, day.count]));
  const shown = daysUpTo(organizationToday(), RECENT_DAYS).map((day) => ({ count: counts.get(day) ?? 0, day }));
  const peak = Math.max(1, ...shown.map((day) => day.count));
  const total = shown.reduce((sum, day) => sum + day.count, 0);
  const first = shown[0]?.day ?? "";
  const last = shown.at(-1)?.day ?? "";

  return (
    <figure className='space-y-1.5'>
      <div
        aria-label={t.visitsChart(number.format(total), RECENT_DAYS, number.format(peak))}
        className='flex h-32 items-end gap-0.5 border-b'
        role='img'
      >
        {shown.map((day, index) => (
          <div
            className={cn(
              "min-w-0 flex-1 rounded-t-sm",
              index === shown.length - 1 ? "bg-primary" : "bg-primary/40",
              day.count === 0 && "bg-transparent"
            )}
            key={day.day}
            style={{ height: `${Math.max(day.count ? 3 : 0, (day.count / peak) * 100)}%` }}
            title={`${formatDay(day.day)}: ${t.visitCount(number.format(day.count))}`}
          />
        ))}
      </div>
      <figcaption className='flex justify-between text-muted-foreground text-xs tabular-nums'>
        <span>{formatDay(first)}</span>
        <span>{total ? t.peakPerDay(number.format(peak)) : t.noVisits}</span>
        <span>{formatDay(last)}</span>
      </figcaption>
    </figure>
  );
};

/**
 * A Link's Visits over a stretch, against the stretch before or split by source, then where they
 * came from and, where Analytics Engine keeps it, by hour. The stretch and the split live in the
 * address beside the tab, so the view can be sent.
 */
const VisitsPanel = ({ link }: { link: Link }) => {
  const [params, setParams] = useSearchParams();
  const range = readRange(params.get("days"));
  const by = readSplit(params.get("by"), LINK_SPLITS);
  const { data, error } = usePanel<ComparedVisits>(`${link.code}:${range}:${by}`, () =>
    api.visits(link.code, range, by)
  );

  const choose = (next: { days?: RangeDays; by?: VisitSplit | null }) =>
    setParams(
      (current) => {
        const query = new URLSearchParams(current);
        const daysParam = rangeParam(next.days === undefined ? range : next.days);
        const byParam = next.by === undefined ? by : next.by;
        query.delete("days");
        query.delete("by");
        if (daysParam) {
          query.set("days", daysParam);
        }
        if (byParam) {
          query.set("by", byParam);
        }
        return query;
      },
      { replace: true }
    );

  return (
    <div>
      <p className='text-muted-foreground text-xs'>{t.visitsEstimate}</p>
      <div className='mt-3 flex flex-wrap items-center justify-between gap-3'>
        <RangePicker onChange={(next) => choose({ days: next })} value={range} />
        <SplitPicker offered={LINK_SPLITS} onChange={(next) => choose({ by: next })} value={by} />
      </div>
      <ErrorText>{error}</ErrorText>
      {!(data || error) && <p className='mt-2 text-muted-foreground text-sm'>{common.loading}</p>}
      {data && (
        <div className='mt-3'>
          <p className='text-sm'>
            {t.totalAbout} <strong>{number.format(data.total)}</strong> {t.totalVisits}
          </p>
          <ChangeNote before={data.previous?.total ?? null} days={stretchDays(data)} now={data.total} />
        </div>
      )}
      {data && (
        <div className='mt-4'>
          <CompareChart data={data} />
        </div>
      )}
      {data && (
        <div className='mt-5 border-t pt-4'>
          <VisitSources visits={data} />
        </div>
      )}
      {organization().hourlyVisits && (
        <div className='mt-5 border-t pt-4'>
          <HourlyVisitsChart load={(days) => api.linkVisitHours(link.code, days)} stamp={link.code} />
        </div>
      )}
    </div>
  );
};

/**
 * The choice of Redirect Type (ADR-0009), with what a permanent one means said beside it while one
 * is chosen.
 */
const RedirectSelect = ({ value, onChange }: { value: RedirectType; onChange: (type: RedirectType) => void }) => (
  <Field hint={t.redirectHint} label={t.redirect}>
    {(props) => (
      <>
        <select {...props} onChange={(event) => onChange(Number(event.target.value) as RedirectType)} value={value}>
          {REDIRECT_TYPES.map((type) => (
            <option key={type} value={type}>
              {t.redirectNames[type]}
            </option>
          ))}
        </select>
        {isPermanent(value) && (
          <p className='rounded-md bg-amber-50 px-3 py-2 text-amber-900 text-sm'>{t.redirectPermanent}</p>
        )}
      </>
    )}
  </Field>
);

const SCHEME = /^https?:\/\//;

/** The host of a Target at the root of its site, where Path Forwarding opens every page there. */
const rootHostOf = (target: string): string | null => {
  try {
    const url = new URL(target);
    return url.pathname === "/" ? url.host : null;
  } catch {
    return null;
  }
};

/** Where `/x` after the Link would lead, or null while the Target typed is not an address yet. */
const forwardingExample = (target: string): string | null => {
  try {
    return forwardedTarget(target, "/x", "");
  } catch {
    return null;
  }
};

/**
 * The choice of Path Forwarding (ADR-0013), with an example while it is on, and a warning when the
 * Target is a whole site.
 */
const ForwardingCheckbox = ({
  checked,
  onChange,
  linkUrl,
  target
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The Link's address, without the scheme where it is shown. */
  linkUrl: string;
  target: string;
}) => {
  const example = checked ? forwardingExample(target) : null;
  const root = checked ? rootHostOf(target) : null;
  return (
    <div className='grid gap-2'>
      <label className='flex items-start gap-2 rounded-lg border p-3 text-sm'>
        <input
          checked={checked}
          className='mt-1'
          onChange={(event) => onChange(event.target.checked)}
          type='checkbox'
        />
        <span className='grid min-w-0 gap-1'>
          <span className='font-medium'>{t.forwarding}</span>
          <span className='text-muted-foreground'>{t.forwardingHint}</span>
          {example && (
            <span className='break-all text-xs'>
              {t.forwardingExample}: <span className='font-mono'>{linkUrl}/x</span> →{" "}
              <span className='font-mono'>{example}</span>
            </span>
          )}
        </span>
      </label>
      {root && <p className='rounded-md bg-amber-50 px-3 py-2 text-amber-900 text-sm'>{t.forwardingRoot(root)}</p>}
    </div>
  );
};

/**
 * Switches Path Forwarding. Mounted when its panel opens, so it starts from the Link as it is now.
 * No confirmation beyond saving: the history says who switched it, and it can be switched back.
 */
const ForwardingForm = ({
  link,
  onChanged,
  onDone
}: {
  link: Link;
  onChanged: (link: Link) => void;
  onDone: () => void;
}) => {
  const [enabled, setEnabled] = useState(link.pathForwarding);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onChanged(await api.setLinkForwarding(link.code, enabled));
      onDone();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  };

  return (
    <form className='space-y-4' onSubmit={save}>
      <ForwardingCheckbox
        checked={enabled}
        linkUrl={link.url.replace(SCHEME, "")}
        onChange={setEnabled}
        target={link.target}
      />
      <p className='text-muted-foreground text-sm'>{t.loggedWithEmail}</p>
      <ErrorText>{error}</ErrorText>
      <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
        <Button onClick={onDone}>{common.cancel}</Button>
        <Button disabled={busy || enabled === link.pathForwarding} type='submit' variant='primary'>
          {busy ? common.saving : common.save}
        </Button>
      </div>
    </form>
  );
};

/**
 * Changes the Redirect Type. Mounted when its panel opens, so it starts from the Link as it is now.
 * No confirmation: visitors still reach the same Target, and it can be changed back - the history
 * says who changed it.
 */
const RedirectForm = ({
  link,
  onChanged,
  onDone
}: {
  link: Link;
  onChanged: (link: Link) => void;
  onDone: () => void;
}) => {
  const [type, setType] = useState<RedirectType>(link.redirectType);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onChanged(await api.setLinkRedirect(link.code, type));
      onDone();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  };

  return (
    <form className='space-y-4' onSubmit={save}>
      <RedirectSelect onChange={setType} value={type} />
      <p className='text-muted-foreground text-sm'>{t.loggedWithEmail}</p>
      <ErrorText>{error}</ErrorText>
      <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
        <Button onClick={onDone}>{common.cancel}</Button>
        <Button disabled={busy || type === link.redirectType} type='submit' variant='primary'>
          {busy ? common.saving : common.save}
        </Button>
      </div>
    </form>
  );
};

/**
 * Rewords the Link Name and its note. Mounted when its panel opens, so it always starts from the
 * Link as it is now. No confirmation: nothing a visitor sees changes, and it can be reworded again.
 */
const DetailsForm = ({
  link,
  onChanged,
  onDone
}: {
  link: Link;
  onChanged: (link: Link) => void;
  onDone: () => void;
}) => {
  const [name, setName] = useState(link.name);
  const [note, setNote] = useState(link.note);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onChanged(await api.updateLinkDetails(link.code, name, note));
      onDone();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  };

  return (
    <form className='space-y-4' onSubmit={save}>
      <Field hint={t.nameHint} label={t.name}>
        {(props) => (
          <input {...props} maxLength={200} onChange={(event) => setName(event.target.value)} required value={name} />
        )}
      </Field>
      <Field label={t.note}>
        {(props) => (
          <textarea
            {...props}
            maxLength={1000}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            value={note}
          />
        )}
      </Field>
      <ErrorText>{error}</ErrorText>
      <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
        <Button onClick={onDone}>{common.cancel}</Button>
        <Button disabled={busy} type='submit' variant='primary'>
          {busy ? common.saving : common.save}
        </Button>
      </div>
    </form>
  );
};

/** Whether the server refused a Target because the Safety Check lists it - which a person may overrule. */
const isListedRefusal = (failure: unknown): boolean =>
  failure instanceof ApiFailure && failure.code === "bad-target" && failure.problem === "unsafe";

/**
 * What to offer when the Safety Check lists the Target typed: the reason, and "Save anyway", which
 * keeps it with visitors warned until a System Administrator exempts it (ADR-0010).
 */
const ListedTarget = ({ busy, onSave }: { busy: boolean; onSave: () => void }) => (
  <div className='space-y-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm'>
    <p className='flex items-start gap-1.5 text-destructive'>
      <ShieldAlertIcon aria-hidden='true' className='mt-0.5 size-4 shrink-0' />
      <span>{text().problems["bad-target:unsafe"]}</span>
    </p>
    <p className='text-muted-foreground'>{t.saveUnsafeHint}</p>
    <div className='flex justify-end'>
      <Button disabled={busy} onClick={onSave} variant='danger'>
        {t.saveUnsafe}
      </Button>
    </div>
  </div>
);

/**
 * Changes the Target in two steps: type the new one, then confirm it beside the old one. The second
 * step is the confirmation the rule asks for - the write happens only from its button.
 */
const TargetForm = ({
  link,
  onChanged,
  onDone
}: {
  link: Link;
  onChanged: (link: Link) => void;
  onDone: () => void;
}) => {
  const [draft, setDraft] = useState("");
  const [reviewing, setReviewing] = useState(false);
  // A preview set by hand describes the old Target; dropping it is the usual wish, so it is the default.
  const hasOwnPreview = Boolean(link.preview.title || link.preview.description || link.preview.image);
  const [resetPreview, setResetPreview] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** The Safety Check listed the Target typed: saving it now is the person's own choice. */
  const [listed, setListed] = useState(false);
  const next = draft.trim();

  const review = (event: FormEvent) => {
    event.preventDefault();
    const problem = next === link.target ? "unchanged" : checkTarget(next, [window.location.hostname]);
    setError(problem ? messageOf({ code: "bad-target", problem }) : "");
    setListed(false);
    setReviewing(!problem);
  };

  const change = async (saveUnsafe = false) => {
    setBusy(true);
    setError("");
    try {
      onChanged(await api.changeTarget(link.code, next, link.target, hasOwnPreview && resetPreview, saveUnsafe));
      onDone();
    } catch (failure) {
      if (isListedRefusal(failure)) {
        setListed(true);
      } else {
        setError(messageOf(failure));
        setReviewing(false);
      }
      setBusy(false);
    }
  };

  if (reviewing) {
    return (
      <div className='space-y-4 text-sm'>
        <p className='text-muted-foreground'>{t.sentOn(link.url)}</p>
        <dl className='space-y-3 rounded-lg border bg-muted/50 p-3'>
          <div>
            <dt className='text-muted-foreground text-xs'>{t.currentTarget}</dt>
            <dd className='break-all text-muted-foreground line-through'>{link.target}</dd>
          </div>
          <div>
            <dt className='text-muted-foreground text-xs'>{t.newTarget}</dt>
            <dd className='break-all font-medium'>{next}</dd>
          </div>
        </dl>
        {hasOwnPreview && (
          <label className='flex items-start gap-2 rounded-lg border p-3'>
            <input
              checked={resetPreview}
              className='mt-1'
              onChange={(event) => setResetPreview(event.target.checked)}
              type='checkbox'
            />
            <span>
              {t.resetPreview}
              {link.preview.title && <> ("{link.preview.title}")</>}
              {t.resetPreviewAfter}
            </span>
          </label>
        )}
        {link.safetyExempt && <p className='rounded-lg border p-3'>{t.exemptionEnds}</p>}
        <p className='text-muted-foreground'>{t.loggedWithEmail}</p>
        {listed && <ListedTarget busy={busy} onSave={() => change(true)} />}
        <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
          <Button disabled={busy} onClick={() => setReviewing(false)}>
            {t.back}
          </Button>
          {!listed && (
            <Button disabled={busy} onClick={() => change()} variant='primary'>
              {busy ? t.changing : t.changeTarget}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form className='space-y-4' onSubmit={review}>
      <div className='text-sm'>
        <p className='text-muted-foreground text-xs'>{t.currentTarget}</p>
        <p className='break-all'>{link.target}</p>
      </div>
      <Field hint={t.newTargetHint} label={t.newTarget}>
        {(props) => (
          <input
            {...props}
            inputMode='url'
            onChange={(event) => setDraft(event.target.value)}
            placeholder='https://'
            required
            spellCheck={false}
            value={draft}
          />
        )}
      </Field>
      <ErrorText>{error}</ErrorText>
      <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
        <Button onClick={onDone}>{common.cancel}</Button>
        <Button type='submit' variant='primary'>
          {t.review}
        </Button>
      </div>
    </form>
  );
};

/** Puts the Link in another of its Unit's Groups, or in none. Nothing a visitor sees changes. */
const GroupForm = ({
  link,
  groups,
  onChanged,
  onDone
}: {
  link: Link;
  groups: LinkGroup[];
  onChanged: (link: Link) => void;
  onDone: () => void;
}) => {
  const [groupId, setGroupId] = useState<number | null>(link.groupId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onChanged(await api.setLinkGroup(link.code, groupId));
      onDone();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  };

  if (groups.length === 0) {
    return (
      <div className='space-y-4 text-sm'>
        <p className='text-muted-foreground'>{t.noGroups}</p>
        <div className='flex justify-end'>
          <Button onClick={onDone}>{common.close}</Button>
        </div>
      </div>
    );
  }

  return (
    <form className='space-y-4' onSubmit={save}>
      <Field label={t.group}>
        {(props) => (
          <select
            {...props}
            onChange={(event) => setGroupId(event.target.value ? Number(event.target.value) : null)}
            value={groupId ?? ""}
          >
            <option value=''>{t.noGroupOption}</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <ErrorText>{error}</ErrorText>
      <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
        <Button onClick={onDone}>{common.cancel}</Button>
        <Button disabled={busy} type='submit' variant='primary'>
          {busy ? common.saving : common.save}
        </Button>
      </div>
    </form>
  );
};

/** The Group a Link is in, named beside it - or nothing, for a Link in none. */
const GroupBadge = ({ groupId, groups }: { groupId: number | null; groups: LinkGroup[] }) => {
  const group = groups.find((candidate) => candidate.id === groupId);
  return group ? (
    <span className='inline-flex max-w-48 items-center gap-1 truncate rounded-full border px-2 py-0.5 text-muted-foreground text-xs'>
      <FolderIcon aria-hidden='true' className='size-3 shrink-0' />
      <span className='truncate'>{group.name}</span>
    </span>
  ) : null;
};

const EnabledBadge = ({ link }: { link: Link }) => {
  if (link.enabled) {
    return <Badge tone='ok'>{t.badgeOn}</Badge>;
  }
  return link.disabledBySystem ? (
    <Badge tone='danger'>{t.badgeOffBySystem}</Badge>
  ) : (
    <Badge tone='muted'>{t.badgeOff}</Badge>
  );
};

const StatusBadge = ({ link }: { link: Link }) => (
  <>
    {isPast(link.expiresAt) ? <Badge tone='muted'>{t.badgeExpired}</Badge> : <EnabledBadge link={link} />}
    {link.hasPassword && <Badge tone='muted'>{t.badgePassword}</Badge>}
    {link.expiresAt && !isPast(link.expiresAt) && (
      <Badge tone='muted'>{t.badgeExpires(formatDateTime(link.expiresAt))}</Badge>
    )}
    {link.warnsVisitors && <Badge tone='danger'>{t.badgeUnsafe}</Badge>}
    {link.safetyExempt && <Badge tone='muted'>{t.badgeExempt}</Badge>}
    {link.archived && <Badge tone='muted'>{t.badgeArchived}</Badge>}
  </>
);

/** What a visitor meets instead of the Target, said under the Link where it is not simply sent on. */
const LinkNotices = ({ link, lockedBySystem }: { link: Link; lockedBySystem: boolean }) => (
  <>
    {link.warnsVisitors && link.unsafeSince && (
      <p className='flex items-start gap-1.5 rounded-md bg-destructive/10 p-2 text-destructive text-xs'>
        <ShieldAlertIcon aria-hidden='true' className='mt-px size-3.5 shrink-0' />
        <span>{t.unsafeNotice(formatDate(link.unsafeSince))}</span>
      </p>
    )}
    {link.safetyExempt && (
      <p className='flex items-start gap-1.5 rounded-md bg-muted p-2 text-muted-foreground text-xs'>
        <ShieldCheckIcon aria-hidden='true' className='mt-px size-3.5 shrink-0' />
        <span>{t.exemptNotice}</span>
      </p>
    )}
    {link.enabled && link.expiresAt && isPast(link.expiresAt) && (
      <p className='text-muted-foreground text-xs'>{t.expiredNotice(formatDateTime(link.expiresAt))}</p>
    )}
    {!link.enabled && (
      <p className='text-muted-foreground text-xs'>
        {t.offNotice}
        {lockedBySystem && t.offNoticeBySystem}
      </p>
    )}
  </>
);

/**
 * Deleting, confirmed by typing the Link Code back - the one step here that cannot be undone. The
 * code stays taken for good (ADR-0004), so what is printed never leads anywhere new.
 */
const DeleteLinkDialog = ({
  link,
  open,
  onClose,
  onDeleted
}: {
  link: Link;
  open: boolean;
  onClose: () => void;
  onDeleted: (code: string) => void;
}) => {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const matches = typed.trim().toLowerCase() === link.code;

  const remove = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.deleteLink(link.code, typed.trim());
      onDeleted(link.code);
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  };

  return (
    <Modal description={link.name} onClose={onClose} open={open} title={t.deleteTitle}>
      <form className='space-y-4 text-sm' onSubmit={remove}>
        <div className='space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3'>
          <p>
            {t.opener} <span className='break-all font-mono'>{link.url}</span> {t.deleteVisitors}
          </p>
          <p>{t.deleteGone(link.code)}</p>
          <p className='text-muted-foreground'>{t.deleteArchiveHint}</p>
        </div>
        <Field label={t.confirmCode(link.code)}>
          {(props) => (
            <input
              {...props}
              autoCapitalize='off'
              autoComplete='off'
              onChange={(event) => setTyped(event.target.value)}
              spellCheck={false}
              value={typed}
            />
          )}
        </Field>
        <ErrorText>{error}</ErrorText>
        <div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
          <Button onClick={onClose}>{common.cancel}</Button>
          <Button disabled={busy || !matches} type='submit' variant='danger'>
            {busy ? t.deleting : t.deleteForGood}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

/** Who may do what to a Link, from the signed-in account. */
const useLinkRights = (link: Link) => {
  const { me } = useSession();
  const isSystemAdmin = me?.isSystemAdmin ?? false;
  const role = me?.units.find((unit) => unit.unitId === link.unitId)?.role;
  return {
    /** A Unit Manager of the Link's Unit, or a System Administrator. */
    canDelete: isSystemAdmin || role === "manager",
    isSystemAdmin,
    /** Switched off by a System Administrator: only one of them switches it back on. */
    lockedBySystem: !link.enabled && link.disabledBySystem && !isSystemAdmin
  };
};

/** Asked before switching a Link off: everyone holding the printed QR meets a notice instead. */
const DisableLinkDialog = ({
  link,
  open,
  busy,
  onConfirm,
  onCancel
}: {
  link: Link;
  open: boolean;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) => {
  const { isSystemAdmin } = useLinkRights(link);
  return (
    <ConfirmDialog
      busy={busy}
      confirmLabel={t.disable}
      onCancel={onCancel}
      onConfirm={onConfirm}
      open={open}
      title={t.disableTitle(link.name)}
    >
      <p>{t.disableVisitors(link.url)}</p>
      <p className='mt-2'>{isSystemAdmin ? t.disableAdmin : t.disableMember}</p>
    </ConfirmDialog>
  );
};

export {
  DeleteLinkDialog,
  DetailsForm,
  DisableLinkDialog,
  ForwardingCheckbox,
  ForwardingForm,
  GroupBadge,
  GroupForm,
  HistoryList,
  HistoryPanel,
  isListedRefusal,
  LinkNotices,
  ListedTarget,
  number,
  RedirectForm,
  RedirectSelect,
  StatusBadge,
  TargetForm,
  useLinkRights,
  usePanel,
  VisitsChart,
  VisitsPanel
};
