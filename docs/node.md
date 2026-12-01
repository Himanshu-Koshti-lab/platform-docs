# Onboard a Node.js project

End to end: metrics and logs into monitoring, the database into PGaas, and releases into RPaaS. The example app is **`orders-service`** (Express) on port **3001** with its own Postgres on **5434**. Replace these with your app's values.

Before you start, the platforms must be running: see [Start the platforms](getting-started.md).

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
```

- Listen on **`0.0.0.0`** so Prometheus in Docker can reach a host-run app.
- Avoid ports **3000** (Grafana), **4000** (RPaaS API), **5173/5174** (RPaaS and PGaas dev UIs).
- Labels use the route **pattern** (`/orders/:id`), never the raw URL — every distinct label value is a new time series.

Check it:

```bash
node app.js
curl -s localhost:3001/metrics | grep -m3 http_requests_total
```

## 3. Database

[`templates/node/db.js`](../templates/node/db.js) creates a `pg` pool from `DATABASE_URL` and sets `application_name`, so the app's sessions are easy to spot in PGaas's **Sessions** table:

```js
const pool = new Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://orders:orders-dev-password@localhost:5434/orders',
  application_name: 'orders-service',
  max: 10,
});
```

## 4. Run it with Docker (recommended)

Use [`templates/node/docker-compose.yml`](../templates/node/docker-compose.yml): app + Postgres, app labelled for log collection and joined to the monitoring network.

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
LOG_FILE=~/Work/monitoring-infrastructure/app-logs/orders-service/app.log node app.js
```

## 5. Monitoring: register the scrape job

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

## 6. PGaas: watch the app's database

```bash
docker exec -i orders-db psql -U orders -d orders < ~/Work/platform-docs/templates/platform/db-readonly-role.sql
```

Add the server to `~/Work/PGaas/pgaas-servers.yml` and restart PGaas. Details: [PGaas](pgaas.md).

## 7. RPaaS: register the app and its first release

```bash
cd ~/Work/RPaaS
npm run db:import -- ~/Work/<your-project>/rpaas/orders-service.json
```

Details: [RPaaS](rpaas.md).

## 8. Verify

| Check | Where | Expected |
|---|---|---|
| Target is UP | http://localhost:9090/targets | `orders-service` **UP** |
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
