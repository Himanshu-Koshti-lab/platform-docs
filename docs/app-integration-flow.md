# How an application uses the platforms

One page with the charts: what your app gets from each platform, the order to plug it in, what happens at runtime, and **where each step is written down**. The steps themselves live in the linked pages; this page is the map.

Example app throughout: `orders-service` (replace with your app's kebab-case name; it is the same name on every platform).

---

## 1. What your app gets (overview chart)

```mermaid
flowchart LR
    APP["Your app<br/>orders-service<br/>Spring Boot / Node.js"]

    subgraph VAULT["vault-manager :8085"]
        V1["Secrets per app + env<br/>read once at startup"]
    end

    subgraph PG["PGaas :8090 / :8102 in kind"]
        P1["Database for the app<br/>(registry + pgaas-agent)"]
        P2["Read-only console<br/>health, sessions, tables"]
    end

    subgraph MON["monitoring-infrastructure"]
        M1["Prometheus :9090<br/>metrics"]
        M2["Alloy → Loki<br/>logs"]
        M3["Grafana :3000<br/>dashboards"]
    end

    subgraph RP["RPaaS :5173"]
        R1["Releases, DEV/QA evidence,<br/>ServiceNow RFC"]
    end

    APP -- "client id + secret" --> V1
    P1 -- "Secret orders-service-db (envFrom)" --> APP
    P2 -. "pgaas_reader (read-only)" .-> APP
    M1 -- "scrapes /actuator/prometheus or /metrics" --> APP
    APP -- "JSON logs" --> M2
    M1 --> M3
    M2 --> M3
    APP -- "application file + releases" --> R1
```

| Platform | Your app gives it | Your app gets back | Guide |
|---|---|---|---|
| vault-manager | `VAULT_URL`, `VAULT_CLIENT_ID`, `VAULT_CLIENT_SECRET` | Passwords and keys as env / `${...}` at startup | [vault/README.md](vault/README.md) |
| PGaas | Registry entry (PR) + app token, or a read-only role | A database + credentials in Secret `<app>-db`; a console to watch it | [pgaas/README.md](pgaas/README.md) |
| Monitoring | Metrics endpoint, JSON logs, scrape job | Metrics, logs and dashboards in Grafana | [monitoring/README.md](monitoring/README.md) |
| RPaaS | `rpaas/<app>.json`, releases, evidence | Release pages and the prod RFC with two approvers | [rpaas/README.md](rpaas/README.md) |

---

## 2. Onboarding flow (do it in this order)

```mermaid
flowchart TD
    A([Start: new app]) --> B["Pick the app name<br/>kebab-case, used everywhere"]
    B --> C["Check free ports<br/>architecture.md"]
    C --> D["Start the four platforms<br/>getting-started.md"]
    D --> E["Copy the checklist into your ticket/PR<br/>onboarding/checklist.md"]

    E --> F["vault-manager<br/>request access → admin creates app,<br/>secrets, one credential per env"]
    F --> G["Wire the vault loader<br/>Spring: VaultEnvironmentPostProcessor<br/>Node: vault.js before db.js"]

    G --> H{"Where does the<br/>database come from?"}
    H -- "kind / Kubernetes<br/>(recommended)" --> H1["PR to PGaas: registry/databases.json<br/>→ admin issues app token<br/>→ deploy pgaas-agent<br/>→ app uses envFrom Secret APP-db"]
    H -- "own Postgres" --> H2["Create pgaas_reader role<br/>→ add entry to pgaas-servers.yml<br/>→ DB password in the vault"]
    H -- "quick experiment" --> H3["PGaas admin creates it in the UI<br/>→ login + password in the vault"]

    H1 --> I
    H2 --> I
    H3 --> I

    I["Monitoring<br/>metrics library + JSON logs<br/>→ scrape job in prometheus.yml<br/>→ target UP, logs in Loki"]
    I --> J["RPaaS<br/>rpaas/APP.json → import<br/>→ first release"]
    J --> K{"Verify<br/>vault audit SECRETS_READ<br/>Prometheus target UP<br/>PGaas sessions visible<br/>RPaaS release listed"}
    K -- "all green" --> L([Onboarded])
    K -- "something fails" --> T["troubleshooting.md<br/>+ the platform's own troubleshooting.md"]
    T --> K
```

---

## 3. What happens at runtime

### App startup (in kind, database from the registry)

```mermaid
sequenceDiagram
    autonumber
    participant AG as pgaas-agent
    participant PG as PGaas
    participant K8s as Secret orders-service-db
    participant APP as orders-service
    participant V as vault-manager

    AG->>PG: POST /api/v1/databases/orders-service/dev (app token)
    PG-->>AG: 202 Accepted
    PG->>PG: get-or-create orders-service-dev-host-request-db
    PG->>AG: signed credentials, only to the url in registry/databases.json
    AG->>K8s: write SPRING_DATASOURCE_*, DATABASE_URL, PG*
    K8s-->>APP: envFrom (pod starts once the Secret exists)
    APP->>V: POST /api/v1/secrets/fetch (client id + secret)
    V-->>APP: {"secrets": {...}, "missing": []}
    Note over APP: stops instead of starting if the vault is down or a key is missing
    APP->>APP: connect to Postgres, serve traffic
```

### While it runs

```mermaid
flowchart LR
    APP["orders-service"] -- "/actuator/prometheus · /metrics<br/>pulled every 15 s" --> PROM["Prometheus"]
    APP -- "stdout (label monitoring.logs=true)<br/>or app-logs/orders-service/*.log" --> ALLOY["Alloy"] --> LOKI["Loki"]
    PROM --> GRAF["Grafana"]
    LOKI --> GRAF
    PGC["PGaas console"] -. "read-only" .-> DB[("orders-service<br/>database")]
    APP --> DB
```

### Release to prod

```mermaid
flowchart LR
    M["Code merged"] --> DEV["Deploy DEV<br/>check Grafana"] --> DE["DEV evidence<br/>in RPaaS"]
    M --> QA["Deploy QA<br/>Grafana + Loki + PGaas"] --> QE["QA evidence<br/>in RPaaS"]
    DE --> RFC["RFC in ServiceNow"]
    QE --> RFC
    RFC --> AP["2 approvals"] --> PROD["Deploy PROD<br/>in the window"] --> W["Watch Grafana + PGaas"] --> C(["Close RFC"])
```

---

## 4. Where to find each step

| # | Step | Who | Where it is written | Code to copy |
|---|---|---|---|---|
| 0 | Port map, Docker vs host | Team | [architecture.md](architecture.md) | |
| 0 | Start the platforms | Team | [getting-started.md](getting-started.md) | |
| 0 | Checklist for the ticket/PR | Team | [onboarding/checklist.md](onboarding/checklist.md) | |
| 1 | Full walk-through, Spring Boot | Team | [onboarding/springboot.md](onboarding/springboot.md) | [`code/app/springboot/`](../code/app/springboot) |
| 1 | Full walk-through, Node.js | Team | [onboarding/node.md](onboarding/node.md) | [`code/app/node/`](../code/app/node) |
| 2 | Request vault access | Team → vault admin | [vault/onboarding.md §3](vault/onboarding.md#3-request-access) | |
| 2 | Create app, secrets, credentials | Vault admin | [vault/onboarding.md §4](vault/onboarding.md#4-admin-create-the-app-secrets-and-credentials) | |
| 2 | Load secrets at startup | Team | [vault/README.md §2–4](vault/README.md#2-give-the-app-its-three-values) | [`code/vault/`](../code/vault) |
| 3 | Database from the registry (kind) | Team PR + PGaas admin token | [pgaas/README.md §4](pgaas/README.md#4-get-a-database-from-the-registry-kubernetes), [7 steps](pgaas/onboarding-walkthrough.md) | [`registry-entry.json`](../code/pgaas/registry-entry.json), [`pgaas-agent.yaml`](../code/pgaas/pgaas-agent.yaml) |
| 3 | Own Postgres, watched by PGaas | Team | [pgaas/README.md §1–2](pgaas/README.md#1-create-a-read-only-role-in-your-database) | [`db-readonly-role.sql`](../code/pgaas/db-readonly-role.sql), [`pgaas-servers.yml`](../code/pgaas/pgaas-servers.yml) |
| 3 | Database created by an admin | PGaas admin | [pgaas/README.md §5](pgaas/README.md#5-or-ask-an-admin-to-create-one) | |
| 3 | Full registry flow, failures, retries | — | [PGaas database-setup.md](https://github.com/Himanshu-Koshti-lab/PGaas/blob/main/docs/database-setup.md) | |
| 4 | Metrics and logs, app in Docker | Team | [monitoring/README.md](monitoring/README.md#app-in-docker) | [`code/monitoring/`](../code/monitoring) |
| 4 | Metrics and logs, app on the host | Team | [monitoring/README.md](monitoring/README.md#app-on-the-host) | |
| 4 | Scrape job + dashboards | Team | [monitoring/README.md](monitoring/README.md#dashboards), [queries.md](monitoring/queries.md) | [`prometheus-job.yml`](../code/monitoring/prometheus-job.yml) |
| 5 | Register the app in RPaaS | Team | [rpaas/README.md §1](rpaas/README.md#1-register-the-application) | [`rpaas-application.json`](../code/rpaas/rpaas-application.json) |
| 5 | Release, evidence, RFC | Team + 2 approvers | [rpaas/README.md §2–5](rpaas/README.md#2-create-a-release) | |
| — | Something broke | Team | [troubleshooting.md](troubleshooting.md) and each platform's `troubleshooting.md` | |

Every file under `code/` and where it goes in your project: [code/README.md](../code/README.md).

## Apps already using this

TaskManager, RPaaS, Vault Manager and Red Skull get their databases from the PGaas registry through pgaas-agent; their `deploy/` folders are working examples of §3.
