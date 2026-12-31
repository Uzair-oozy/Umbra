# Healthy Local Load Result

Recorded 2026-12-31 on the supplied Windows examination environment.

- Operations: 1,000
- Concurrent clients: 20
- Independent campaign decisions: 100
- Successful operations: 1,000
- Unexpected failures: 0
- Deliberate conflicts: 0
- p50: 22.455 ms
- p95: 135.739 ms
- Catalogue stations: 12
- Seed: 3012026

The workload contained 100 plan decisions against independent campaigns, 200 catalogue reads, and 700 live campaign reads. It passed the 500 ms p95 target and 1% unexpected-failure target in the healthy local run.
