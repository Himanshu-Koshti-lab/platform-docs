# Onboarding checklist

Copy into your ticket or PR and tick as you go.

```markdown
## Onboarding: <app-name>

### Basics
- [ ] App name (kebab-case): `________`
- [ ] Stack: Spring Boot / Node.js
- [ ] App port (not 3000, 3100, 4000, 5173, 5174, 8080, 8090, 9090, 9100, 12345): `____`
- [ ] App Postgres published port (not 5432, 5433): `____`
- [ ] Runs in: Docker / host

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
- [ ] Read-only role `pgaas_reader` created with `pg_monitor`
- [ ] Entry added to `PGaas/pgaas-servers.yml` with `id: <app-name>`
- [ ] PGaas restarted; server card shows **up**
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
