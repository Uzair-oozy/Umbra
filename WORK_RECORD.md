# Individual Work Record

## Release work

- Baseline audit and requirement extraction from the supplied examination package.
- Scientific geometry, stable reconstruction, network optimisation and catalogue validation implementation.
- State-machine custody improvements for Live/Sealed operations and revision rules.
- Command key canonicalisation and historical cache separation.
- React campaign, observer, evidence and publication workflows.
- 27 automated unit checks and live Meridian replay verification.
- Release package, report and reproducibility documentation.

## Self-review

The implementation was rebuilt and tested after each material change. Independent checks included the central one-second transit, tangent geometry, posterior sum, budget constraints, revision progression, role restrictions and replay against the exported Meridian journal.

## Verification commands

```powershell
npm ci
npm run build
npm test
npm run check
npm run smoke
node scripts/field.cjs data/meridian.json meridian
node scripts/replay.cjs exports/meridian.json
```
