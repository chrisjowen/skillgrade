# Release Process

This document describes how changes reach production, who is accountable at each
stage, and the conditions under which a release must be stopped or reversed.
Every engineer who ships code is expected to know this process well enough to
run it without checking the docs during an incident.

## Cadence

Scheduled releases ship every **Thursday** at 10:00 UTC. We deliberately avoid
Friday releases so that any fallout lands during a normal working day with the
full team available. Off-cycle hotfix releases are permitted for security fixes
and severity-one incidents, but they follow the same gates described below — the
only thing that changes is the timing.

## Roles

- **Release manager**: owns the release, gives the final go/no-go, and is the
  single point of decision if the steps below disagree with reality.
- **Release engineer**: cuts the branch, runs the pipeline, and performs the
  deploy.
- **On-call engineer**: watches dashboards during and after the rollout and owns
  the rollback decision once the change is live.

## Steps

1. **Cut a release branch on Wednesday.** This freezes what is going out and
   lets last-minute changes be evaluated explicitly rather than sliding in.
2. **Run the full regression suite.** It must be green. A flaky or failing
   **regression** run blocks the release; do not override it. If a test is
   genuinely broken rather than catching a real bug, fix or quarantine it
   through the normal process before proceeding.
3. **Get sign-off from the release manager.** No release proceeds without a
   recorded **sign-off**. The sign-off confirms the regression suite passed, the
   changelog is accurate, and any risky changes have a rollback plan.
4. **Deploy to staging, then to production behind a feature flag.** Staging must
   look healthy for at least 15 minutes before promotion. In production, new
   behavior stays dark behind the flag until it is deliberately enabled.

## Monitoring and rollback

For the first 30 minutes after a production deploy, the on-call engineer watches
the error-rate and latency dashboards closely. If the **error rate exceeds 2%**
within that window, **roll back** immediately and page the on-call rotation —
investigate only after the system is stable again. Rolling back is never treated
as a failure; shipping a known-bad release and leaving it live is.

## After the release

Once the release is stable, the release engineer updates the changelog, closes
the release ticket, and posts a short summary in `#releases` noting what shipped
and any flags that are still pending enablement.
