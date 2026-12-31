# Umbra Evidence Bundle

- `integration-result.json` — real HTTP/PostgreSQL idempotency and conflict result
- `e2e-results.json` — 3 Playwright browser journeys
- `screenshots/` — desktop, phone and role screenshots
- `playwright-report/` — HTML browser test report
- `grafana.png` — Grafana home screenshot
- `prometheus-up.json` — both replicas reported up
- `prometheus-loss.json` — west reported down during replica-loss exercise
- `healthy-load.json` — 1,000-operation healthy workload
- `lost-replica-load.json` — 1,000-operation single-replica workload
- `recovery-load.json` — 1,000-operation recovered workload
- `umbra.sql` — live PostgreSQL backup
- `DISTRIBUTED_REPORT.md` — distributed environment and incident report
- `POSTGRESQL_RESTORE.md` — backup/restore and query-plan evidence
- `REDIS_REPORT.md` — cache key, cold/warm and invalidation evidence
- `RELEASE_RECORD.md` — source/image/release verification
