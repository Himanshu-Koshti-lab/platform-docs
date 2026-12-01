# Onboard a Node.js project

End to end: secrets from vault-manager, metrics and logs into monitoring, the database into PGaas, and releases into RPaaS. The example app is **`orders-service`** (Express) on port **3001** with its own Postgres on **5435**. Replace these with your app's values.

Before you start, the platforms (including vault-manager) must be running: see [Start the platforms](getting-started.md).

---

## 1. Packages

```bash
npm install express prom-client pino pg
```

| Package | For |
|---|---|
| `prom-client` | Metrics endpoint for Prometheus |
| `pino` | JSON-line logs for Loki |
| `pg` | Postgres (any driver/ORM works — Prisma, Knex, TypeORM — PGaas doesn't care) |

## 2. Metrics and logs

Copy [`templates/node/monitoring.js`](../templates/node/monitoring.js) into your project. It exports:

| Export | What |
|---|---|
| `monitor` | Express middleware: counts requests and times them, labelled by method, **route pattern** and status; logs 5xx |
| `metricsHandler` | Serves `/metrics` |
| `logger` | pino logger; stdout by default, or a file when `LOG_FILE` is set |
| `register` | prom-client registry, for your own business metrics |

Wire it in `app.js`:

```js
const express = require('express');
const { logger, monitor, metricsHandler } = require('./monitoring');
const { loadSecretsIntoEnv } = require('./vault');

async function main() {
  // Secrets first: db.js reads DB_USER / DB_PASSWORD when it is required (see step 3)
  const keys = await loadSecretsIntoEnv(['DB_USER', 'DB_PASSWORD']);
  logger.info({ keys }, 'secrets loaded from vault');      // names only, never values
  const { pool } = require('./db');

  const app = express();
  app.use(monitor);
  app.get('/metrics', metricsHandler);
  app.get('/health', async (req, res) => {
    await pool.query('select 1');
    res.json({ status: 'UP' });
  });

  app.get('/orders/:id', async (req, res) => {
    const { rows } = await pool.query('select * from orders where id = $1', [req.params.id]);
    logger.info({ orderId: req.params.id }, 'order fetched');
    res.json(rows[0] ?? null);
  });

  const PORT = process.env.PORT || 3001;
  app.listen(PORT, '0.0.0.0', () => logger.info({ port: PORT }, 'server started'));
}

main().catch((err) => {
  logger.fatal({ err: err.message }, 'startup failed');   // shows up in Loki
  process.exit(1);
});
```

- Listen on **`0.0.0.0`** so Prometheus in Docker can reach a host-run app.
- Avoid ports **3000** (Grafana), **4000** (RPaaS API), **5173/5174/5175** (RPaaS, PGaas and vault UIs), **8085** (vault API).
- Labels use the route **pattern** (`/orders/:id`), never the raw URL — every distinct label value is a new time series.

Check it (without the vault for now; step 3 turns it on):

```bash
VAULT_ENABLED=false DB_USER=orders DB_PASSWORD=orders-dev-password node app.js
curl -s localhost:3001/metrics | grep -m3 http_requests_total
```

## 3. Secrets: vault-manager

Copy [`templates/node/vault.js`](../templates/node/vault.js) (no packages; Node 18+ `fetch`). `app.js` above already calls it before requiring `db.js`.

1. In the vault UI (http://localhost:5175), create `orders-service`, add `DB_USER` and `DB_PASSWORD` in the **DEV** tab, and generate a client credential.
2. Put the three values in a git-ignored `.env`:

   ```bash
   VAULT_URL=http://localhost:8085
   VAULT_CLIENT_ID=orders-service-dev-<hex>
   VAULT_CLIENT_SECRET=<shown once>
   ```

3. Run with `node --env-file=.env app.js`.

If the vault is down, the credential is wrong or a key is missing, the app logs `startup failed` with the reason and exits. Full guide: [vault-manager](vault.md).

## 4. Database

[`templates/node/db.js`](../templates/node/db.js) creates a `pg` pool: host, port and database from plain env vars, user and password from the vault. It sets `application_name`, so the app's sessions are easy to spot in PGaas's **Sessions** table:

```js
const pool = new Pool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5435),
  database: process.env.DB_NAME ?? 'orders',
  user: process.env.DB_USER,            // from the vault
  password: process.env.DB_PASSWORD,    // from the vault
  application_name: 'orders-service',
});
```

## 5. Run it with Docker (recommended)

Use [`templates/node/docker-compose.yml`](../templates/node/docker-compose.yml): app + Postgres, app labelled for log collection, joined to the monitoring network, and pointed at the vault on the host (`host.docker.internal:8085`). Keep `VAULT_CLIENT_ID` / `VAULT_CLIENT_SECRET` in the `.env` next to it. On a host with ufw, open port 8085 to Docker first: see [vault → App in Docker](vault.md#6-app-in-docker).

A minimal `Dockerfile`:

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 3001
CMD ["node", "app.js"]
```

```bash
docker compose up -d --build
```

Running on the host instead? Set `LOG_FILE` and see [Monitoring → App on the host](monitoring.md#app-on-the-host):

```bash
LOG_FILE=~/Work/monitoring-infrastructure/app-logs/orders-service/app.log node --env-file=.env app.js
```

## 6. Monitoring: register the scrape job

In `~/Work/monitoring-infrastructure/prometheus/prometheus.yml`, under `scrape_configs`:

```yaml
  - job_name: orders-service
    static_configs:                           # /metrics is the default path
      - targets: ["orders-service:3001"]      # on the host: "host.docker.internal:3001"
        labels:
          env: dev
```

```bash
curl -X POST http://localhost:9090/-/reload
```

## 7. PGaas: watch the app's database

```bash
docker exec -i orders-db psql -U orders -d orders < ~/Work/platform-docs/templates/platform/db-readonly-role.sql
```

Add the server to `~/Work/PGaas/pgaas-servers.yml` and restart PGaas. Details: [PGaas](pgaas.md).

## 8. RPaaS: register the app and its first release

```bash
cd ~/Work/RPaaS
npm run db:import -- ~/Work/<your-project>/rpaas/orders-service.json
```

Details: [RPaaS](rpaas.md).

## 9. Verify

| Check | Where | Expected |
|---|---|---|
| Target is UP | http://localhost:9090/targets | `orders-service` **UP** |
| Secrets | vault UI → **Audit log** (http://localhost:5175) | `SECRETS_READ` by `orders-service-dev-…` at the app's start time |
| Metrics | Prometheus: `up{job="orders-service"}` | `1` |
| Logs | Grafana → Explore → Loki: `{container="orders-service"}` (host: `{app="orders-service"}`) | Recent JSON lines |
| Database | http://localhost:8090/?server=orders-service | Server **up**; Sessions show `application_name = orders-service` |
| Release | http://localhost:5173/orders-service/release/v1.1.0 | Release page |

## Useful Node metrics

| Panel | PromQL |
|---|---|
| Requests/sec | `sum(rate(http_requests_total{job="orders-service"}[5m]))` |
| p95 latency | `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{job="orders-service"}[5m])))` |
| 5xx/sec | `sum(rate(http_requests_total{job="orders-service",status=~"5.."}[5m]))` |
| Event loop lag p99 | `nodejs_eventloop_lag_p99_seconds{job="orders-service"}` |
| Heap used | `nodejs_heap_size_used_bytes{job="orders-service"}` |
| Error logs/min (Loki) | `sum(count_over_time({container="orders-service"} \| json \| level="50" [1m]))` |

pino writes numeric levels: `50` error, `40` warn, `30` info. Ready-made Grafana dashboard: **11159** (Node.js application).
