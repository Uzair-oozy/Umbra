# Umbra Operations Guide

## Clean local launch

```powershell
npm ci
npm run build
npm test
npm start
```

Open `http://127.0.0.1:3000/`.

## Clean replay

```powershell
node scripts/field.cjs data/meridian.json meridian
node scripts/replay.cjs exports/meridian.json
```

## Docker launch

```powershell
node scripts/setup.cjs
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

Open `http://127.0.0.1:8080/`. PostgreSQL and Redis remain on the Compose network. Prometheus is on `127.0.0.1:9090` and Grafana on `127.0.0.1:3100`.

## Cache behaviour

Live campaign reads use key `campaign:<id>` with a 20-second expiry and are invalidated after an accepted decision. Historical reads bypass the live cache. If Redis is unavailable, reads and writes continue against the PostgreSQL/SQL.js authoritative store at increased database load.

## Recovery

An HTTP timeout is not proof that a command failed. Reuse the stable command key and same campaign/version/action/payload; an identical replay receives the original result, while a changed command conflicts.
