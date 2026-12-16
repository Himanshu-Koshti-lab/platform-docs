# Code

Files to copy into your project, or into the platform repos, to wire an app into vault-manager, monitoring-infrastructure, PGaas and RPaaS. The guides in [`../docs`](../docs/README.md) explain each step; this folder holds the code they refer to, split the same way:

```
code/
├── app/          all four platforms wired together (start here)   ↔ docs/onboarding/
├── vault/        vault-manager                                     ↔ docs/vault/
├── monitoring/   metrics, logs, Prometheus                         ↔ docs/monitoring/
├── pgaas/        database console, registry, pgaas-agent           ↔ docs/pgaas/
└── rpaas/        releases                                          ↔ docs/rpaas/
```

In each platform folder, `springboot/` and `node/` hold files that go **into your app**; files at the top go **into the platform** (its repo, its config, or the database it watches).

Every file uses the example app **`orders-service`** (Spring Boot on 8081, Node on 3001, its Postgres on 5435). Replace the name, package and ports with yours, and every `<placeholder>`.

## Spring Boot project: what to copy

| File | Put it at | Does |
|---|---|---|
| [`app/springboot/application.yml`](app/springboot/application.yml) | `src/main/resources/application.yml` | Vault settings, datasource, port 8081, metrics, JSON logs |
| [`app/springboot/pom-dependencies.xml`](app/springboot/pom-dependencies.xml) | inside `<dependencies>` in `pom.xml` | Postgres driver |
| [`app/springboot/Dockerfile`](app/springboot/Dockerfile) | project root | Image from the built jar |
| [`app/springboot/docker-compose.yml`](app/springboot/docker-compose.yml) | project root | App + its Postgres, on the monitoring network, pointed at the vault |
| [`app/springboot/.env.example`](app/springboot/.env.example) | project root, as `.env` (git-ignored) | Vault client id and secret, local DB password |
| [`vault/springboot/VaultEnvironmentPostProcessor.java`](vault/springboot/VaultEnvironmentPostProcessor.java) | `src/main/java/<your package>/vault/` | Loads secrets from the vault before the context starts (Boot 3.x and 4.x) |
| [`vault/springboot/spring.factories`](vault/springboot/spring.factories) | `src/main/resources/META-INF/spring.factories` | Registers the class above |
| [`vault/springboot/application-test.yml`](vault/springboot/application-test.yml) | `src/test/resources/application-test.yml` | Runs tests without the vault (`@ActiveProfiles("test")`) |
| [`monitoring/springboot/pom-dependencies.xml`](monitoring/springboot/pom-dependencies.xml) | inside `<dependencies>` in `pom.xml` | Actuator and Micrometer Prometheus |

Guide: [docs/onboarding/springboot.md](../docs/onboarding/springboot.md)

## Node.js (Express) project: what to copy

All into the project root. Packages: `npm install express prom-client pino pg`.

| File | Does |
|---|---|
| [`app/node/app.js`](app/node/app.js) | Entry point: loads secrets, then the DB pool, metrics, routes |
| [`app/node/db.js`](app/node/db.js) | `pg` pool; user and password come from the vault |
| [`app/node/Dockerfile`](app/node/Dockerfile) | Production image |
| [`app/node/docker-compose.yml`](app/node/docker-compose.yml) | App + its Postgres, on the monitoring network, pointed at the vault |
| [`app/node/.env.example`](app/node/.env.example) | Copy as `.env` (git-ignored): vault client id and secret, DB settings for host runs |
| [`vault/node/vault.js`](vault/node/vault.js) | Loads secrets from the vault into `process.env` |
| [`monitoring/node/monitoring.js`](monitoring/node/monitoring.js) | prom-client metrics, pino JSON logs, Express middleware |

`app.js` requires `./vault`, `./monitoring` and `./db`, so all three sit next to it. Guide: [docs/onboarding/node.md](../docs/onboarding/node.md)

## Platform side (once per app)

| File | Goes into | Then |
|---|---|---|
| [`monitoring/prometheus-job.yml`](monitoring/prometheus-job.yml) | `monitoring-infrastructure/prometheus/prometheus.yml`, under `scrape_configs` | `curl -X POST localhost:9090/-/reload` |
| [`pgaas/db-readonly-role.sql`](pgaas/db-readonly-role.sql) | run in your app's database, as its owner | |
| [`pgaas/pgaas-servers.yml`](pgaas/pgaas-servers.yml) | `PGaas/pgaas-servers.yml`, under `pgaas.servers` | restart PGaas |
| [`pgaas/registry-entry.json`](pgaas/registry-entry.json) | `PGaas/registry/databases.json`, by pull request (app in kind) | a PGaas admin issues the app token |
| [`pgaas/pgaas-agent.yaml`](pgaas/pgaas-agent.yaml) | your app's `deploy/` folder (app in kind) | the agent as a sidecar in your app's Deployment; `kubectl apply`; the app reads Secret `<app>-db` |
| [`pgaas/pgaas-login.sh`](pgaas/pgaas-login.sh) | run it: signs a script in to PGaas 0.13.0+ (encrypted password) | `curl -b <jar>` the API |
| [`rpaas/rpaas-application.json`](rpaas/rpaas-application.json) | your project, e.g. `rpaas/orders-service.json` | `npm run db:import -- <file>` in RPaaS |

The vault needs no platform-side file: the app and its secrets are created in the vault UI ([docs/vault/README.md](../docs/vault/README.md#1-put-your-apps-secrets-in-the-vault)).

## Never commit

`.env`, real passwords, and vault client secrets. The example values here (`orders-dev-password`, `change-me`) are local-development dummies.
