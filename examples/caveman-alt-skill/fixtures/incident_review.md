# Incident Review: API Outage 2026-05-12

On 2026-05-12 the payments API was down for 47 minutes starting 14:03 UTC.
Root cause: a database connection pool exhaustion after a config change by the
platform team. Customer impact: ~12,000 failed checkout attempts.

## Decision
We will cap the connection pool at 200 and add an alert at 80% utilization.
Owner: Priya (platform). Due: 2026-05-26.

## Risks
If the cap is too low, peak traffic may queue. We accept this trade-off for now.
