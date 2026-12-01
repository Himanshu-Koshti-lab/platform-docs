# Platform Docs

How to run any **Spring Boot** or **Node.js** project on top of four in-house platforms:

| Platform | What it gives your app | Repo |
|---|---|---|
| **vault-manager** | Secrets per app and environment (dev/qa/prod), loaded once at startup with a client id + secret; encrypted at rest, audited | [vault-manager](https://github.com/Himanshu-Koshti-lab/vault-manager) |
| **PGaas** | A read-only console for your app's PostgreSQL: health, size, connection pools, sessions, tables, recent operations | [PGaas](https://github.com/Himanshu-Koshti-lab/PGaas) |
| **RPaaS** | A release page per version, DEV/QA evidence, and the ServiceNow RFC (with two approvers) for prod releases | [RPaaS](https://github.com/Himanshu-Koshti-lab/RPaaS) |
| **monitoring-infrastructure** | Metrics (Prometheus), logs (Loki via Alloy) and dashboards (Grafana) | [monitoring-infrastructure](https://github.com/Himanshu-Koshti-lab/monitoring-infrastructure) |

Each platform's own README stays the reference for that platform. This repo is the glue: what to change in **your** project so it plugs into all four, and in what order.

```
your app (orders-service)   Spring Boot :8081 / Node :3001
 │
 ├── secrets, once at startup ──▶ vault-manager        API :8085 · UI :5175
 ├── metrics + logs ────────────▶ monitoring-infra     Prometheus :9090 · Loki · Grafana :3000
 ├── JDBC / pg ─────────────────▶ app Postgres :5435   ◀── read-only ── PGaas :8090
 └── release metadata ──────────▶ RPaaS                UI :5173 · RFCs in ServiceNow
```

## Start here

1. [Architecture and port map](docs/architecture.md) — what runs where, and which ports your app must avoid
2. [Start the platforms](docs/getting-started.md) — bring up all four locally
3. Onboard your project, end to end:
   - [Spring Boot project](docs/springboot.md)
   - [Node.js project](docs/node.md)
4. Per-platform details:
   - [vault-manager: secrets for your app](docs/vault.md)
   - [PGaas: watch your app's database](docs/pgaas.md)
   - [RPaaS: releases, evidence and RFCs](docs/rpaas.md)
   - [Monitoring: metrics, logs, dashboards](docs/monitoring.md)
5. [Onboarding checklist](docs/checklist.md) — copy into your ticket or PR
6. [Troubleshooting](docs/troubleshooting.md)

## Templates

Copy-paste starting points, all using the example name `orders-service`:

| File | Use |
|---|---|
| [`templates/springboot/pom-dependencies.xml`](templates/springboot/pom-dependencies.xml) | Actuator, Micrometer Prometheus, Postgres driver |
| [`templates/springboot/application.yml`](templates/springboot/application.yml) | Port, datasource, metrics, JSON logs |
| [`templates/springboot/docker-compose.yml`](templates/springboot/docker-compose.yml) | App + its Postgres, wired into the monitoring network |
| [`templates/springboot/VaultEnvironmentPostProcessor.java`](templates/springboot/VaultEnvironmentPostProcessor.java) | Loads vault secrets before the context starts (Boot 3.x and 4.x) |
| [`templates/node/monitoring.js`](templates/node/monitoring.js) | prom-client metrics + pino JSON logs + Express middleware |
| [`templates/node/vault.js`](templates/node/vault.js) | Loads vault secrets into `process.env` at startup |
| [`templates/node/db.js`](templates/node/db.js) | `pg` pool; user and password from the vault |
| [`templates/node/docker-compose.yml`](templates/node/docker-compose.yml) | App + its Postgres, wired into the monitoring network |
| [`templates/platform/db-readonly-role.sql`](templates/platform/db-readonly-role.sql) | Read-only role so PGaas can watch your database |
| [`templates/platform/pgaas-servers.yml`](templates/platform/pgaas-servers.yml) | Entry to add your database to PGaas |
| [`templates/platform/prometheus-job.yml`](templates/platform/prometheus-job.yml) | Scrape job for your app |
| [`templates/platform/rpaas-application.json`](templates/platform/rpaas-application.json) | Application file to import into RPaaS |

## Conventions

- **One name everywhere.** The app name (`orders-service`) is the Spring `spring.application.name` / Node `APP_NAME`, the container name, the Prometheus `job_name`, the log folder under `app-logs/`, the PGaas server `id`, the vault application and the RPaaS application `id`. That is what lets you jump from a release in RPaaS to its metrics, logs and database.
- **Lowercase kebab-case** names (`orders-service`, `payment-worker`). RPaaS requires it for application IDs.
- **Placeholders** look like `<this>`; replace them before using a template.
