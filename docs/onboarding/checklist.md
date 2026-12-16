# Onboarding checklist

Copy into your ticket or PR and tick as you go.

```markdown
## Onboarding: <app-name>

### Basics
- [ ] App name (kebab-case): `________`
- [ ] Stack: Spring Boot / Node.js
- [ ] App port (not 3000, 3100, 4000, 5173, 5174, 5175, 8080, 8085, 8090, 9090, 9100, 12345): `____`
- [ ] App Postgres published port (not 5432, 5433, 5434): `____`
- [ ] Runs in: Docker / host

### vault-manager
- [ ] Access requested from the vault admin ([vault/onboarding.md](../vault/onboarding.md)), no values in the request
- [ ] Application `<app-name>` created in the vault UI
- [ ] Secrets added per environment (passwords, keys; not URLs or other config)
- [ ] One client credential per environment; client secret stored in a git-ignored `.env` / platform secret store
- [ ] Spring: `VaultEnvironmentPostProcessor` copied and registered in `spring.factories` / Node: `vault.js` called before `db.js`
- [ ] Docker on a ufw host: port 8085 allowed from `172.16.0.0/12`
- [ ] App starts and the vault Audit log shows `SECRETS_READ` for its client id
- [ ] Startup logs show key names only, never values

### Monitoring
- [ ] Metrics library added (Micrometer Prometheus / prom-client)
- [ ] Metrics endpoint responds (`/actuator/prometheus` or `/metrics`)
- [ ] Logs are JSON lines (stdout in Docker, `app-logs/<app>/` on host)
- [ ] Docker: container has label `monitoring.logs=true` and joins `monitoring-infrastructure_monitoring`
- [ ] Host: listens on `0.0.0.0`; firewall allows the monitoring subnet
- [ ] Scrape job added to `monitoring-infrastructure/prometheus/prometheus.yml`, Prometheus reloaded
- [ ] Target UP at http://localhost:9090/targets
- [ ] Logs visible in Grafana Explore (Loki)
- [ ] Dashboard imported (4701/12900 or 11159) or own dashboard saved to `grafana/dashboards/`

### PGaas
- [ ] PGaas viewer login for each team member (admin adds them under **Users**)
- [ ] Database from: own Postgres / registry + pgaas-agent (kind) / created by a PGaas admin

Own Postgres:
- [ ] Read-only role `pgaas_reader` created with `pg_monitor`
- [ ] Entry added to `PGaas/pgaas-servers.yml` with `id: <app-name>`
- [ ] PGaas restarted; server card shows **up**

Registry + pgaas-agent (kind):
- [ ] PR to PGaas adding `{"app": "<app-name>", "env": "dev", "url": "http://<app-name>-pgaas-agent.product-dev.svc.cluster.local:8080"}` to `registry/databases.json`, merged
- [ ] App token issued by a PGaas admin (Registry → issue token), stored in Secret `<app-name>-pgaas-token` without echoing it
- [ ] `pgaas-agent.yaml` merged into `deploy/` (agent as a sidecar in the app's pod, Service with `publishNotReadyAddresses: true`) and applied; `kubectl logs deploy/<app-name> -c pgaas-agent` shows the delivery
- [ ] App reads Secret `<app-name>-db` (`envFrom`); no DB password in the vault or `.env`
- [ ] Registry screen shows the database **Ready** and delivery **Delivered**

Created by a PGaas admin:
- [ ] Login and password stored in the vault (`DB_USER`, `DB_PASSWORD`)

All:
- [ ] App's sessions visible under Info → Sessions

### RPaaS
- [ ] Application file in repo at `rpaas/<app-name>.json`
- [ ] Imported (`npm run db:import -- <file>`)
- [ ] Environments listed; `prod` present if releases need an RFC
- [ ] First release created
- [ ] DEV evidence uploaded
- [ ] QA evidence uploaded
- [ ] RFC raised with two approvers (prod apps)
```
