# Release Record

## Local source release

- Git commit: 26b4cf60
- Release tag: `v1.0.0-final`
- Docker image: `umbra:local`
- Docker Desktop: 4.34.2
- Docker Engine: 27.2.0
- Application endpoint: `127.0.0.1:18080` in the Windows environment
- Standard Linux endpoint: `127.0.0.1:8080` through Compose default port variables

## Verification

- `npm run check`: passed
- `npm run build`: passed
- `npm test`: 27 passed
- `npm run test:e2e`: 3 passed
- Distributed smoke rehearsal: passed
- Meridian replay: passed
- Integration command/idempotency/conflict suite: passed
- PostgreSQL restore: passed
- Redis warm-read demonstration: passed
- Lost-replica workload: passed
- Recovery workload: passed

## External release limitations

No private GitHub remote or protected registry credentials were available to this execution. A private repository and protected runner must publish the tested image and record the immutable registry digest before remote delivery is claimed.
