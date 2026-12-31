# PostgreSQL Restore and Query-Plan Evidence

## Backup

A SQL backup was created from the live PostgreSQL service and restored into a separate `umbra-restore` PostgreSQL 17 container.

Evidence:

- Restored campaigns: 121
- Restored decisions: 666
- Restored campaign `meridian-final`: present
- Restored phase: `Sealed`
- Restored version: 9
- Restored Meridian journal entries: 9

The backup file is `umbra.sql`.

## Frequently used history query

```sql
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT * FROM decision
WHERE campaign='meridian-final'
ORDER BY version;
```

Observed result:

- Bitmap Heap Scan on `decision`
- Recheck on `campaign = 'meridian-final'`
- Bitmap Index Scan on `decision_campaign_key_key`
- 9 returned rows
- Execution time: 0.774 ms

The current unique `(campaign, key)` index supplied the campaign filter. The addition of a dedicated `(campaign, version)` index is preferable for reducing sorting and preserving the lookup at substantially larger history volumes.

## Replay agreement

The exported `meridian-final` journal was replayed with 9 accepted commands and reconstructed the Sealed version-9 state.
