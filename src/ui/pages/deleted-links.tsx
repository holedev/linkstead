import { type FormEvent, useState } from "react";
import { Badge, Button, ConfirmDialog, ErrorText, Field, formatDateTime, formatNumber, Modal } from "@/components/app";
import { api, type DeletedLink, type UnitOverview } from "../api";
import { text } from "../i18n";
import { messageOf } from "../messages";
import { useLoaded } from "../use-loaded";

/**
 * The Deleted Links, for a System Administrator (ADR-0011): each can go back to a Unit, switched
 * off, for the Unit to give it a new Target - or be purged, which frees its Link Code for the next
 * Link to take. Nowhere else lists them.
 */

const t = text().deletedLinks;
const { common } = text();

/** Restores a Link into the Unit chosen - its own while that is live - after a confirmation. */
const RestoreButton = ({ link, units, onDone }: { link: DeletedLink; units: UnitOverview[]; onDone: () => void }) => {
  const [unitId, setUnitId] = useState(link.unitDissolved ? "" : String(link.unitId));
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const unit = units.find((candidate) => String(candidate.id) === unitId) ?? null;

  const restore = async () => {
    if (!unit) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.adminRestoreLink(link.code, unit.id);
      setConfirming(false);
      onDone();
    } catch (failure) {
      setError(messageOf(failure));
      setConfirming(false);
    }
    setBusy(false);
  };

  return (
    <div className='flex flex-wrap items-end gap-2'>
      <Field label={t.restoreTo}>
        {(props) => (
          <select {...props} onChange={(event) => setUnitId(event.target.value)} value={unitId}>
            <option value=''>{t.pickUnit}</option>
            {units.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Button disabled={busy || !unit} onClick={() => setConfirming(true)}>
        {t.restore}
      </Button>
      <ErrorText>{error}</ErrorText>
      <ConfirmDialog
        busy={busy}
        confirmLabel={t.restore}
        onCancel={() => setConfirming(false)}
        onConfirm={restore}
        open={confirming}
        title={t.restoreTitle(link.name)}
        tone='primary'
      >
        {t.restoreBody(`${window.location.origin}/${link.code}`, unit?.name ?? "")}
      </ConfirmDialog>
    </div>
  );
};

/** Purges a Link once its code is typed back, saying plainly that the code is then free. */
const PurgeDialog = ({ link, onClose, onDone }: { link: DeletedLink; onClose: () => void; onDone: () => void }) => {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const matches = typed.trim().toLowerCase() === link.code;

  const purge = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.adminPurgeLink(link.code, typed.trim());
      onDone();
    } catch (failure) {
      setError(messageOf(failure));
      setBusy(false);
    }
  };

  return (
    <Modal description={link.name} onClose={onClose} open title={t.purgeTitle}>
      <form className='space-y-4 text-sm' onSubmit={purge}>
        <div className='space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3'>
          <p>{t.purgeGone(formatNumber(link.visits))}</p>
          <p className='font-medium text-destructive'>{t.purgeFrees(`${window.location.origin}/${link.code}`)}</p>
        </div>
        <Field label={text().linkForms.confirmCode(link.code)}>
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
            {busy ? t.purging : t.purge}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

const DeletedLinksPage = () => {
  const deleted = useLoaded(0, () => api.adminDeletedLinks().then((answer) => answer.links));
  const units = useLoaded(0, () => api.adminUnits().then((answer) => answer.units));
  const [purging, setPurging] = useState<DeletedLink | null>(null);

  if (deleted.error || units.error) {
    return <ErrorText>{deleted.error || units.error}</ErrorText>;
  }
  if (!(deleted.data && units.data)) {
    return <p className='text-muted-foreground text-sm'>{common.loading}</p>;
  }
  if (deleted.data.length === 0) {
    return <p className='text-muted-foreground text-sm'>{t.none}</p>;
  }
  const done = () => {
    setPurging(null);
    deleted.reload();
    units.reload();
  };

  return (
    <div className='space-y-3'>
      <p className='text-muted-foreground text-sm'>{t.lead}</p>
      <ul className='space-y-3'>
        {deleted.data.map((link) => (
          <li className='space-y-3 rounded-md border p-3 text-sm' key={link.code}>
            <div className='flex flex-wrap items-center gap-2'>
              <p className='min-w-0 flex-1 break-words font-medium'>
                {link.name} <span className='font-mono text-primary text-xs'>/{link.code}</span>
              </p>
              {link.unitDissolved && <Badge tone='muted'>{t.unitDissolved}</Badge>}
            </div>
            <p className='break-all text-muted-foreground text-xs'>
              {link.unitName} - {link.target}
            </p>
            <p className='text-muted-foreground text-xs'>
              {t.deletedBy(formatDateTime(link.deletedAt), link.deletedBy ?? text().linkForms.byUnknown)} -{" "}
              {t.visits(formatNumber(link.visits))}
            </p>
            <div className='flex flex-wrap items-end justify-between gap-2'>
              <RestoreButton link={link} onDone={done} units={units.data ?? []} />
              <Button onClick={() => setPurging(link)} variant='danger'>
                {t.purge}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {purging && <PurgeDialog link={purging} onClose={() => setPurging(null)} onDone={done} />}
    </div>
  );
};

export { DeletedLinksPage };
