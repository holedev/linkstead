/**
 * The outside services an installation may be connected to (CONTEXT.md: Integration). Each is
 * switched on by how the installation is set up - a secret, a binding - and never by the
 * Organization's settings; a System Administrator only sees whether it is there and works.
 */

/** The scheduled jobs that talk to an Integration, whose last run is kept. */
const INTEGRATION_JOBS = ["safety-check", "visit-rollup"] as const;
type IntegrationJob = (typeof INTEGRATION_JOBS)[number];

/** A try of an Integration: it answered, or why not in a few words - never a secret. */
type Probe = { ok: true } | { ok: false; problem: string };

/** The last run of a job, or null before the first. */
type JobRun = { ranAt: Date; ok: boolean; detail: string } | null;

export { INTEGRATION_JOBS, type IntegrationJob, type JobRun, type Probe };
