# Redis Cache Evidence

## Key structure

- Live key: `campaign:<id>`
- Expiry: 20 seconds
- Historical reads: no live cache lookup
- Invalidation: delete `campaign:<id>` after an accepted or replayed decision
- Fallback: Redis failures are caught; the database remains authoritative

## Observed warm-read result

After flushing Redis and warming 100 reads across 10 campaign names:

- Redis DBSIZE: 10
- Observed keys: `campaign:warm-0` through `campaign:warm-9`
- Example TTL for `campaign:warm-0`: 19 seconds

The cache stores derived campaign views. Campaign state, decisions, command keys and snapshots remain in PostgreSQL/SQL.js.
