# Release Process

Releases ship every Thursday at 10:00 UTC.

## Steps
1. Cut a release branch on Wednesday.
2. Run the full regression suite (must be green).
3. Get sign-off from the release manager.
4. Deploy to staging, then production behind a feature flag.

## Rollback
If error rate exceeds 2% within 30 minutes, roll back immediately and page the on-call.
