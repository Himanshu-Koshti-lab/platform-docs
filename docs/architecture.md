# Architecture and port map

## What each platform does for your app

| Concern | Platform | How it connects to your app | Your app needs to… |
|---|---|---|---|
| Metrics | monitoring-infrastructure (Prometheus) | **Pulls** `GET /actuator/prometheus` (Spring) or `GET /metrics` (Node) every 15 s | Expose the endpoint and be reachable from Docker |
| Logs | monitoring-infrastructure (Alloy → Loki) | Reads container stdout (label `monitoring.logs=true`) or files in `app-logs/<app>/*.log` | Log JSON lines to stdout or to that folder |
| Dashboards | monitoring-infrastructure (Grafana) | Reads Prometheus and Loki | Nothing — import or build dashboards |
| Secrets | vault-manager | Your app **calls** `GET/POST /api/v1/secrets` once at startup with its client id + secret | Load secrets before starting; fail fast if the vault is unreachable or a key is missing |
| Database visibility | PGaas | Opens its **own read-only** JDBC pool to your Postgres | Provide a read-only role; nothing changes in app code |
| Database (in kind) | PGaas registry + pgaas-agent | The agent beside your app asks PGaas with an app token; PGaas creates `<app>-<env>-host-request-db` and sends the signed credentials only to the registry `url`; the agent writes Secret `<app>-db` | One line in PGaas's `registry/databases.json` by PR, the agent manifest, and `envFrom` on the Secret. No code |
| Releases | RPaaS | Nothing at runtime — you register the app and its releases | Keep the app's metadata (owner, repo, environments) in an RPaaS application file |
| Change approval | RPaaS → ServiceNow | RFC raised from the release page, only when the app has a `prod` environment | Upload DEV and QA evidence before raising the RFC |

The vault is the only platform your app calls, and only at startup. Prometheus, Alloy and PGaas reach in; RPaaS is driven by people. In kind, pgaas-agent (not your app) calls PGaas for the database.

## Port map (local)

Everything below is already taken when all three platforms run on one machine. **Pick app ports outside this list.**

| Port | Used by |
|---|---|
| 3000 | Grafana |
| 3100 | Loki |
| 4000 | RPaaS API |
| 5173 | RPaaS web (dev) |
| 5174 | PGaas web (dev, only while running `npm run dev`) |
| 5175 | vault-manager admin UI (moved from its default 5173, see [vault](vault/setup.md)) |
| 5432 | RPaaS Postgres |
| 5433 | PGaas demo Postgres |
| 5434 | vault-manager Postgres |
| **8080** | **RPaaS local ServiceNow mock** — clashes with Spring Boot's default port |
| 8085 | vault-manager API (moved from its default 8080) |
| 8090 | PGaas |
| 8102 | PGaas in kind (`make port-forward`) |
| 15432 | Postgres of PGaas in kind, for managed and registry databases (`make db-port-forward`) |
| 9090 | Prometheus |
| 9100 | Node Exporter |
| 12345 | Alloy |

Recommended for your project (used in every example here):

| Port | What |
|---|---|
| **8081** | Spring Boot app (`server.port: 8081`) |
| **3001** | Node.js app |
| **5435** | Your app's own Postgres (published from Docker) |

If you run a second app, keep going: 8082 / 3002 / 5436, and so on.

## Docker networks

| Network | Created by | Who joins it |
|---|---|---|
| `monitoring-infrastructure_monitoring` | `monitoring-infrastructure` compose | Prometheus, Loki, Alloy, Grafana — and **your app container**, so Prometheus can scrape it by name |

PGaas runs on the host (not in Docker), so it reaches your database through the published port (`localhost:5435`). It does not need to join any network.

## Namespaces in kind

Kubernetes namespaces can't be nested, so each group and environment gets one flat namespace, with the labels
`group` and `env` (Red Skull's sidebar groups by them). Tracking issue: [#13](https://github.com/Himanshu-Koshti-lab/platform-docs/issues/13).

| Namespace | Labels | Runs |
|---|---|---|
| `infra-dev` | `group: infra`, `env: dev` | PGaas + its Postgres, Vault Manager, RPaaS (+ local ServiceNow); one per cluster: Red Skull and the monitoring stack |
| `product-dev` | `group: product`, `env: dev` | TaskManager, and your product apps |
| `infra-qa`, `infra-prod` | `group: infra`, `env: qa` / `prod` | PGaas + its Postgres, Vault Manager, RPaaS (qa: one replica each) |
| `product-qa`, `product-prod` | `group: product`, `env: qa` / `prod` | TaskManager, and your product apps |

- An app reaches the infra of **its own environment**: `pgaas.infra-<env>.svc.cluster.local:8090`,
  `postgres.infra-<env>.svc.cluster.local:5432`, `vault-manager.infra-<env>.svc:8080`.
- **Environments can't reach each other.** Every namespace has the NetworkPolicy `allow-same-environment`: only pods of
  namespaces with the same `env` label may connect. `product-dev` reaches `infra-dev`, never `infra-prod`.
  kubectl port-forward is not affected.
- **Monitoring** (monitoring-infrastructure) runs once, in `infra-dev`, and covers every environment. Logs and
  container CPU/memory of every pod need nothing from an app. For app metrics, a pod opts in with the annotations
  `prometheus.io/scrape`, `port` and `path`; the NetworkPolicy `allow-monitoring` in every namespace lets only that
  Prometheus (`app=prometheus` in `infra-dev`) in. Grafana `make port-forward` → http://localhost:8105, dashboard
  *Kubernetes apps*, filtered by `env`.
- **One PGaas per environment**, each serving only its own entries of `registry/databases.json`
  (`PGAAS_REGISTRY_ENVIRONMENTS`). An app needs one registry entry and one token per environment.
- **Quota:** each namespace has a ResourceQuota (infra: 4 Gi requested memory, 8 Gi limits, 30 pods; product: half)
  and container defaults for containers that set no requests or limits.
- **Local ports** per environment: dev as in the port map above, qa +100, prod +200 (PGaas 8102 / 8202 / 8302; its
  Postgres 15432 / 25432 / 35432). Red Skull (8091) and the monitoring stack (Grafana 8105, Prometheus 8106) are one per cluster, in `infra-dev`, and cover every environment.
- Each repo deploys with Kustomize: `deploy/base/` (the same everywhere, no namespace) and `deploy/overlays/<env>/`
  (namespace and what differs). `make deploy ENV=dev` is the default; `make undeploy` keeps the shared namespace.
- The namespace object is in every repo's overlay, identical, so whichever deploys first creates it.

## Where the app runs: two modes

| | App in Docker (recommended) | App on the host (`mvn spring-boot:run`, `node app.js`) |
|---|---|---|
| Prometheus target | `orders-service:8081` | `host.docker.internal:8081` |
| Network | Join `monitoring-infrastructure_monitoring` | Listen on `0.0.0.0`; allow the monitoring subnet through the host firewall |
| Logs | stdout + label `monitoring.logs=true` | Write JSON to `monitoring-infrastructure/app-logs/orders-service/app.log` |
| Loki query | `{container="orders-service"}` | `{app="orders-service"}` |

The onboarding guides cover both.
