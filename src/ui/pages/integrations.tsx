import { type ReactNode, useState } from "react";
import { Badge, Button, Card, ConfirmDialog, ErrorText, formatDate, formatDateTime } from "@/components/app";
import { api, type Integrations, type JobRun } from "../api";
import { text } from "../i18n";
import { messageOf } from "../messages";
import { useLoaded } from "../use-loaded";
import { ExemptionButton } from "./safety-exemption";

/**
 * The Integrations, for a System Administrator: which outside services this installation is set up
 * with, whether each answers - tried as the page opens - how its scheduled job last ran, and how to
 * set up the ones missing. Nothing here sets a secret: those live on the platform. Only the Safety
 * Check can be switched off from here, for an administrator who cannot reach the platform.
 */

const t = text().integrations;

/** Where each service's provider explains it, beyond the steps shown here. */
const DOCS = {
  analyticsEngine: "https://developers.cloudflare.com/analytics/analytics-engine/",
  logos: "https://developers.cloudflare.com/r2/buckets/create-buckets/",
  safeBrowsing: "https://console.cloud.google.com/apis/library/safebrowsing.googleapis.com"
};

type Standing = { status: "working" | "failing" | "absent"; problem: string | null };

const StatusBadge = ({ status }: Standing) => {
  if (status === "working") {
    return <Badge tone='ok'>{t.working}</Badge>;
  }
  return status === "failing" ? <Badge tone='danger'>{t.failing}</Badge> : <Badge tone='muted'>{t.absent}</Badge>;
};

const LastRun = ({ run }: { run: JobRun }) => {
  if (!run) {
    return <p className='text-muted-foreground text-xs'>{t.neverRan}</p>;
  }
  return run.ok ? (
    <p className='text-muted-foreground text-xs'>{t.lastRun(formatDateTime(run.ranAt))}</p>
  ) : (
    <p className='text-destructive text-xs'>{t.lastRunFailed(formatDateTime(run.ranAt), run.detail)}</p>
  );
};

/** The steps to set an Integration up, folded away once it works. */
const Steps = ({ steps, open, href }: { steps: string[]; open: boolean; href: string }) => (
  <details className='rounded-md border bg-muted/50 p-3 text-sm' open={open}>
    <summary className='cursor-pointer font-medium'>{t.howTo}</summary>
    <ol className='mt-2 list-decimal space-y-1 pl-5'>
      {steps.map((step) => (
        <li className='break-words' key={step}>
          {step}
        </li>
      ))}
    </ol>
    <a className='mt-2 inline-block text-primary text-xs underline' href={href} rel='noreferrer' target='_blank'>
      {t.docs}
    </a>
  </details>
);

const IntegrationCard = ({
  title,
  about,
  standing,
  steps,
  docs,
  children
}: {
  title: string;
  about: string;
  standing: Standing;
  steps: string[];
  docs: string;
  children?: ReactNode;
}) => (
  <Card>
    <div className='flex flex-wrap items-center gap-2'>
      <h3 className='min-w-0 flex-1 font-semibold'>{title}</h3>
      <StatusBadge {...standing} />
    </div>
    <p className='mt-1 text-muted-foreground text-sm'>{about}</p>
    {standing.problem && <p className='mt-2 break-words font-mono text-destructive text-xs'>{standing.problem}</p>}
    <div className='mt-3 space-y-3'>
      {children}
      <Steps href={docs} open={standing.status !== "working"} steps={steps} />
    </div>
  </Card>
);

/** The Organization-wide switch, behind a confirmation when it switches the check off. */
const SafetySwitch = ({ enabled, onChanged }: { enabled: boolean; onChanged: () => void }) => {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const set = async (next: boolean) => {
    setBusy(true);
    setError("");
    try {
      await api.adminSetSafetyCheck(next);
      onChanged();
    } catch (failure) {
      setError(messageOf(failure));
    }
    setConfirming(false);
    setBusy(false);
  };

  return (
    <div className='space-y-2'>
      {!enabled && <p className='rounded-md bg-destructive/10 p-2 text-destructive text-sm'>{t.checkSwitchedOff}</p>}
      <Button
        disabled={busy}
        onClick={() => (enabled ? setConfirming(true) : set(true))}
        variant={enabled ? "plain" : "primary"}
      >
        {enabled ? t.checkOff : t.checkOn}
      </Button>
      <ErrorText>{error}</ErrorText>
      <ConfirmDialog
        busy={busy}
        confirmLabel={t.checkOff}
        onCancel={() => setConfirming(false)}
        onConfirm={() => set(false)}
        open={confirming}
        title={t.checkOffTitle}
      >
        {t.checkOffBody}
      </ConfirmDialog>
    </div>
  );
};

/** The Links the Safety Check marked or a System Administrator exempted, each with what can be done. */
const SafetyLinks = ({ links, onChanged }: { links: Integrations["safetyLinks"]; onChanged: () => void }) => {
  const exempt = links.filter((link) => link.exempt).length;
  return (
    <div className='rounded-md border p-3'>
      <h4 className='font-medium text-sm'>{t.safetyLinks}</h4>
      {links.length === 0 ? (
        <p className='mt-1 text-muted-foreground text-sm'>{t.noSafetyLinks}</p>
      ) : (
        <>
          <p className='mt-1 text-muted-foreground text-xs'>{t.safetyLinksCount(links.length - exempt, exempt)}</p>
          <ul className='mt-2 divide-y'>
            {links.map((link) => (
              <li className='flex flex-wrap items-center gap-2 py-2 text-sm' key={link.code}>
                <div className='min-w-0 flex-1'>
                  <p className='break-words font-medium'>
                    {link.name} <span className='font-mono text-primary text-xs'>/{link.code}</span>
                  </p>
                  <p className='break-all text-muted-foreground text-xs'>
                    {link.unitName} - {link.target}
                  </p>
                  <p className='text-xs'>
                    {link.exempt && <Badge tone='muted'>{t.exemptBadge}</Badge>}{" "}
                    {link.unsafeSince ? (
                      <span className='text-destructive'>{t.stillListed(formatDate(link.unsafeSince))}</span>
                    ) : (
                      <span className='text-muted-foreground'>{t.noLongerListed}</span>
                    )}
                  </p>
                </div>
                <ExemptionButton link={link} onChanged={onChanged} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

const IntegrationsPage = () => {
  const { data, error, reload } = useLoaded(0, () => api.adminIntegrations());
  if (error) {
    return <ErrorText>{error}</ErrorText>;
  }
  if (!data) {
    return <p className='text-muted-foreground text-sm'>{t.loading}</p>;
  }
  const { safeBrowsing, analyticsEngine, logos } = data;
  return (
    <div className='space-y-4'>
      <p className='text-muted-foreground text-sm'>{t.lead}</p>
      <IntegrationCard
        about={t.safeBrowsingAbout}
        docs={DOCS.safeBrowsing}
        standing={safeBrowsing}
        steps={t.safeBrowsingSteps}
        title={t.safeBrowsing}
      >
        {safeBrowsing.status !== "absent" && (
          <>
            <LastRun run={safeBrowsing.lastRun} />
            <SafetySwitch enabled={safeBrowsing.enabled} onChanged={reload} />
          </>
        )}
        <SafetyLinks links={data.safetyLinks} onChanged={reload} />
      </IntegrationCard>
      <IntegrationCard
        about={t.analyticsEngineAbout}
        docs={DOCS.analyticsEngine}
        standing={analyticsEngine}
        steps={t.analyticsEngineSteps}
        title={t.analyticsEngine}
      >
        {analyticsEngine.missing.length > 0 && (
          <p className='text-destructive text-sm'>{t.analyticsEngineMissing(analyticsEngine.missing.join(", "))}</p>
        )}
        {analyticsEngine.status !== "absent" && <LastRun run={analyticsEngine.lastRun} />}
      </IntegrationCard>
      <IntegrationCard about={t.logosAbout} docs={DOCS.logos} standing={logos} steps={t.logosSteps} title={t.logos} />
    </div>
  );
};

export { IntegrationsPage };
