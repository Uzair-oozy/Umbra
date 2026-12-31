# Engineering Record

## Significant decisions

1. **SQL.js locally, PostgreSQL in deployment** — constraints: offline laptop use and assessed distributed deployment. Alternative: PostgreSQL-only. Selected a database abstraction with SQL.js fallback and PostgreSQL system-of-record. Reconsider if SQL.js persistence or PostgreSQL-specific transaction behaviour becomes the bottleneck.

2. **Stable command keys with canonical payload comparison** — constraints: network clients may lose responses. Alternatives: key-only replay or actor-only replay. Selected full actor/action/version/payload comparison, with sorted station arrays. Reconsider if command payloads grow beyond the current small schema.

3. **Logistic usable-sky model** — constraint: small synthetic archive and offline operation. Alternatives: constant and empirical table. Selected the logistic model because development evidence reduced Brier error from 0.252583 to 0.171265. Reconsider if a reproducible alternative materially improves test-time calibration or changes operational decisions.

4. **Stable log-space reconstruction** — constraint: very unlikely evidence can underflow direct products. Alternatives: direct multiplication and normalisation. Selected log weights with one maximum subtraction. Reconsider if scientific likelihood parameters change or underflow remains despite the stable representation.

## Definition of Done

Implementation, lockfile/build/type checks, unit verification, live rehearsal, replay reproduction, source review, and package export are complete before release promotion.

## AI assistance record

AI assistance was used for code review, test design, scientific implementation checks and report generation. Claims were verified by independent TypeScript builds, 27 automated tests, live rehearsal and journal replay; the final engineering decisions remain human/engineer-controlled.
