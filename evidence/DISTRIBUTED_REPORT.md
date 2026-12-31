# Distributed Observatory Evidence

## Environment

- Docker Desktop 4.34.2
- Docker Engine 27.2.0
- PostgreSQL 17 Alpine
- Redis 7 Alpine
- Two API replicas: east and west
- NGINX application endpoint: `127.0.0.1:18080`
- Prometheus: `127.0.0.1:19090`
- Grafana: `127.0.0.1:13100`

Windows restricted loopback port 8080 in this environment. The Compose file therefore parameterizes host ports and defaults to the examination ports on Linux; the local Windows evidence uses `EDGE_PORT=18080`, `PROMETHEUS_PORT=19090`, and `GRAFANA_PORT=13100`.

## Application-level verification

- `/health` returned HTTP 200 through NGINX with `X-Node` and `X-Request-Id`.
- The smoke campaign was sealed with 8 journal entries.
- `meridian-final` was sealed at version 9 and replayed independently.
- Redis warm reads populated 10 `campaign:warm-*` keys with a 20-second TTL.

## Healthy workload

See `healthy-load.json`:

- 1,000 operations
- 20 concurrent clients
- 100 accepted independent-campaign decisions
- 1,000 successful operations
- 0 unexpected failures
- p50 13.265 ms
- p95 68.116 ms

## Lost-replica workload

West was stopped and the east replica remained healthy and served HTTP 200. See `lost-replica-load.json`:

- 1,000 operations
- 100 accepted decisions
- 1,000 successful operations
- p50 14.223 ms
- p95 60.611 ms

Prometheus recorded `east:3000 = 1` and `west:3000 = 0` during the outage in `prometheus-loss.json`.

## Recovery workload

West was started again and both replicas returned to healthy state. See `recovery-load.json`:

- 1,000 operations
- 1,000 successful operations
- p50 17.171 ms
- p95 74.253 ms

## Alert definitions

- **Loss-of-redundancy alert:** evaluate `min(up{job="umbra"}) == 0` for 1 minute. Evidence is `prometheus-loss.json`. First response: check east/west health and NGINX upstream state. Recovery: `count(up{job="umbra"} == 1) == 2` for 2 minutes.
- **Degraded-experience alert:** evaluate 95th-percentile HTTP latency above 500 ms for 5 minutes or unexpected failure rate above 1%. Evidence is request and load JSON. Recovery: latency below 500 ms and failures below 1% for 5 minutes.
