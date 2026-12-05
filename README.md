# Platform Docs

How to run any **Spring Boot** or **Node.js** project on top of four in-house platforms:

| Platform | What it gives your app | Repo |
|---|---|---|
| **vault-manager** | Secrets per app and environment (dev/qa/prod), loaded once at startup with a client id + secret; encrypted at rest, audited | [vault-manager](https://github.com/Himanshu-Koshti-lab/vault-manager) |
| **PGaas** | A read-only console for your app's PostgreSQL (health, size, connection pools, sessions, tables, recent operations), and in kind a database for your app from its registry, delivered by pgaas-agent | [PGaas](https://github.com/Himanshu-Koshti-lab/PGaas) |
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
   - [Spring Boot project](docs/onboarding/springboot.md)
   - [Node.js project](docs/onboarding/node.md)
4. Per platform (each with its guide, `setup.md` and `troubleshooting.md`):
   - [vault-manager: secrets for your app](docs/vault/README.md) ([team onboarding](docs/vault/onboarding.md))
   - [PGaas: watch your app's database, or get one from the registry](docs/pgaas/README.md)
   - [RPaaS: releases, evidence and RFCs](docs/rpaas/README.md)
   - [Monitoring: metrics, logs, dashboards](docs/monitoring/README.md)
5. [Onboarding checklist](docs/onboarding/checklist.md) — copy into your ticket or PR
6. [Troubleshooting](docs/troubleshooting.md)

## Repository layout

```
platform-docs/
├── docs/                     guides: what to do, in what order, and why  (index: docs/README.md)
│   ├── architecture.md  getting-started.md  troubleshooting.md
│   ├── onboarding/           springboot.md  node.md  checklist.md   (all four platforms, end to end)
│   ├── vault/                README.md  setup.md  troubleshooting.md  onboarding.md
│   ├── monitoring/           README.md  setup.md  troubleshooting.md  queries.md
│   ├── pgaas/                README.md  setup.md  troubleshooting.md
│   └── rpaas/                README.md  setup.md  troubleshooting.md
└── code/                     the files those guides use, split the same way
    ├── app/                  springboot/  node/        all four wired together: application.yml, app.js, compose, Dockerfile, .env
    ├── vault/                springboot/  node/        vault loader (Spring + Node), spring.factories, test config
    ├── monitoring/           springboot/  node/        metrics/log deps and middleware; prometheus-job.yml
    ├── pgaas/                                          read-only SQL role, pgaas-servers.yml entry, registry entry, pgaas-agent.yaml, pgaas-login.sh
    └── rpaas/                                          application file to import
```

[`docs/README.md`](docs/README.md) indexes the guides; [`code/README.md`](code/README.md) lists every file and where it goes.

## Conventions

- **One name everywhere.** The app name (`orders-service`) is the Spring `spring.application.name` / Node `APP_NAME`, the container name, the Prometheus `job_name`, the log folder under `app-logs/`, the PGaas server `id`, the vault application and the RPaaS application `id`. That is what lets you jump from a release in RPaaS to its metrics, logs and database.
- **Lowercase kebab-case** names (`orders-service`, `payment-worker`). RPaaS requires it for application IDs.
- **Placeholders** look like `<this>`; replace them before using a file from `code/`.
