# RPaaS: releases, evidence and RFCs

RPaaS gives every release of your app its own page — what's in it, when it ships, how to roll back, DEV/QA evidence — and raises the ServiceNow **RFC** for prod releases, with two approvers.

Start it first: [rpaas/setup.md](setup.md). Problems: [rpaas/troubleshooting.md](troubleshooting.md). Code: [`code/rpaas/`](../../code/rpaas) (the application file to import).

Nothing in your app's code changes. You register the app once, then create a release for every version you ship.

## 1. Register the application

Keep an application file in your project, e.g. `<your-project>/rpaas/orders-service.json`, from [`code/rpaas/rpaas-application.json`](../../code/rpaas/rpaas-application.json):

```json
{
  "id": "orders-service",
  "name": "Orders Service",
  "description": "Order API (Spring Boot)",
  "version": "1.0.0",
  "status": "active",
  "owner": { "team": "Orders Team", "email": "orders-team@example.com" },
  "repository": { "url": "https://github.com/<org>/orders-service", "defaultBranch": "main" },
  "servicenow": {
    "configurationItem": "orders-service",
    "assignmentGroup": "Service Desk",
    "changeType": "normal",
    "incidentCategory": "software"
  },
  "environments": [
    { "name": "dev",  "url": "http://localhost:8081" },
    { "name": "qa",   "url": "https://orders-qa.example.com" },
    { "name": "prod", "url": "https://orders.example.com" }
  ],
  "tags": ["springboot", "postgres"]
}
```

Import it:

```bash
cd ~/Work/RPaaS
npm run db:import -- ~/Work/<your-project>/rpaas/orders-service.json            # add
npm run db:import -- ~/Work/<your-project>/rpaas/orders-service.json --replace  # update
```

Or in the UI: **Applications → Register application → Import JSON**.

| Field | Rule |
|---|---|
| `id` | Lowercase letters, digits, dashes. Use the app name. Not one of the reserved ids: `api`, `webhooks`, `applications`, `rfcs`, `incidents`, `register`, `releases`, `login`, `new`, `edit` |
| `version` | The version currently in prod |
| `environments` | An RFC is required **only if** one is named `prod` |
| `servicenow.changeType` | `normal`, `standard` or `emergency` — sets the RFC lifecycle |

Tip: put the Grafana dashboard and PGaas links in the environment `url`s or the description so they show on every release page.

## 2. Create a release

On the application page: **New release**.

| Field | Example | Rule |
|---|---|---|
| Version | `1.1.0` | Same as your `pom.xml` `<version>` / `package.json` `version` |
| Rollback version | `1.0.0` | Must differ from the version |
| Date and window | tomorrow, 10:00–14:00 | Must start in the future (in the release timezone); default 10:00–14:00 |
| Timezone | `Asia/Kolkata` | IANA name |
| Notes | "Add order cancellation endpoint" | At least one |

The page is at `http://localhost:5173/orders-service/release/v1.1.0`.

## 3. Upload evidence

Both are required before an RFC can be raised. PNG, JPEG, GIF or WebP, ≤ 10 MB each, ≤ 20 per section.

Good evidence comes straight from the other two platforms:

| Section | Screenshot |
|---|---|
| **DEV** | Build passing (`./mvnw verify` / `npm test`); Prometheus target **UP**; Grafana app dashboard after a smoke test (requests, 0 5xx) |
| **QA** | Test run report; Grafana p95 latency and error rate during the QA run; Loki showing no `ERROR` logs; PGaas Tables view after migrations ran |

Once the RFC is raised, the evidence is attached to it in ServiceNow and can't be changed.

## 4. Raise the RFC (prod apps only)

On the release page: **Raise RFC**. Enter justification, implementation plan, test plan, risk and impact, and choose **two approvers** (different people, neither of them you). Everything else comes from the release.

A good implementation plan for these stacks:

```
1. Deploy orders-service v1.1.0 (docker compose pull && docker compose up -d).
2. Confirm target UP: http://<prometheus>/targets.
3. Watch Grafana for 15 min: 5xx rate, p95 latency, error logs.
4. Check PGaas: no blocked sessions, migrations applied.
Backout: redeploy v1.0.0 (rollback version) and restore DB backup if a migration ran.
```

## 5. Approve, implement, close

1. Each approver signs in, opens the release page and **approves** or **rejects** with a comment. Both approve → RFC **Scheduled**.
2. In the window: **Start implementation**, deploy, watch Grafana and PGaas.
3. **Close RFC** with *Successful*, *Successful with issues* or *Unsuccessful* and notes.
4. Update the app's `version` in the application file and re-import with `--replace`.

Apps without a `prod` environment skip steps 4–5: deploy in the release window.

## Release flow with all three platforms

```
 code merged ─► build + test ─► deploy DEV ─► Grafana/Prometheus check ─► DEV evidence ─┐
                                                                                        ├─► RFC ─► 2 approvals ─► deploy PROD in window
            deploy QA ─► QA tests ─► Grafana + Loki + PGaas check ─► QA evidence ───────┘                                  │
                                                                                                                           ▼
                                                                    watch Grafana (metrics, logs) + PGaas (sessions) ─► close RFC
```
