# Code

Files to copy into your project, or into the platform repos, to wire an app into vault-manager, monitoring-infrastructure, PGaas and RPaaS. The guides in [`../docs`](../docs) explain each step; this folder holds the code they refer to.

Every file uses the example app **`orders-service`** (Spring Boot on 8081, Node on 3001, its Postgres on 5435). Replace the name, package and ports with yours, and every `<placeholder>`.

## `springboot/`: copy into a Spring Boot project

| File | Put it at | Does |
|---|---|---|
| [`pom-dependencies.xml`](springboot/pom-dependencies.xml) | inside `<dependencies>` in `pom.xml` | Actuator, Micrometer Prometheus, Postgres driver |
| [`application.yml`](springboot/application.yml) | `src/main/resources/application.yml` | Vault settings, datasource, port 8081, metrics, JSON logs |
| [`VaultEnvironmentPostProcessor.java`](springboot/VaultEnvironmentPostProcessor.java) | `src/main/java/<your package>/vault/` | Loads secrets from the vault before the context starts (Boot 3.x and 4.x) |
| [`spring.factories`](springboot/spring.factories) | `src/main/resources/META-INF/spring.factories` | Registers the class above |
| [`application-test.yml`](springboot/application-test.yml) | `src/test/resources/application-test.yml` | Runs tests without the vault (`@ActiveProfiles("test")`) |
| [`Dockerfile`](springboot/Dockerfile) | project root | Image from the built jar |
| [`docker-compose.yml`](springboot/docker-compose.yml) | project root | App + its Postgres, on the monitoring network, pointed at the vault |
| [`.env.example`](springboot/.env.example) | project root, as `.env` (git-ignored) | Vault client id and secret, local DB password |

Guide: [docs/springboot.md](../docs/onboarding/springboot.md)

## `node/`: copy into a Node.js (Express) project

| File | Put it at | Does |
|---|---|---|
| [`app.js`](node/app.js) | project root | Entry point: loads secrets, then the DB pool, metrics, routes |
| [`vault.js`](node/vault.js) | project root | Loads secrets from the vault into `process.env` |
| [`monitoring.js`](node/monitoring.js) | project root | prom-client metrics, pino JSON logs, Express middleware |
| [`db.js`](node/db.js) | project root | `pg` pool; user and password come from the vault |
| [`Dockerfile`](node/Dockerfile) | project root | Production image |
| [`docker-compose.yml`](node/docker-compose.yml) | project root | App + its Postgres, on the monitoring network, pointed at the vault |
| [`.env.example`](node/.env.example) | project root, as `.env` (git-ignored) | Vault client id and secret, DB host settings for host runs |

Packages: `npm install express prom-client pino pg`. Guide: [docs/node.md](../docs/onboarding/node.md)

## `platform/`: add to the platform repos (once per app)

| File | Goes into | Then |
|---|---|---|
| [`prometheus-job.yml`](platform/prometheus-job.yml) | `monitoring-infrastructure/prometheus/prometheus.yml`, under `scrape_configs` | `curl -X POST localhost:9090/-/reload` |
| [`db-readonly-role.sql`](platform/db-readonly-role.sql) | run in your app's database, as its owner | |
| [`pgaas-servers.yml`](platform/pgaas-servers.yml) | `PGaas/pgaas-servers.yml`, under `pgaas.servers` | restart PGaas |
| [`rpaas-application.json`](platform/rpaas-application.json) | your project, e.g. `rpaas/orders-service.json` | `npm run db:import -- <file>` in RPaaS |

The vault needs no file: the app and its secrets are created in the vault UI ([docs/vault.md](../docs/vault/README.md#1-put-your-apps-secrets-in-the-vault)).

## Never commit

`.env`, real passwords, and vault client secrets. The example values here (`orders-dev-password`, `change-me`) are local-development dummies.
