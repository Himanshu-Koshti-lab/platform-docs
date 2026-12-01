# Monitoring: metrics, logs, dashboards

The full guides live in the monitoring-infrastructure repo — [onboarding](https://github.com/Himanshu-Koshti-lab/monitoring-infrastructure/blob/main/docs/onboarding.md), [Java](https://github.com/Himanshu-Koshti-lab/monitoring-infrastructure/blob/main/docs/java-application.md), [Node](https://github.com/Himanshu-Koshti-lab/monitoring-infrastructure/blob/main/docs/node-application.md), [logs](https://github.com/Himanshu-Koshti-lab/monitoring-infrastructure/blob/main/docs/logs.md). This page is the summary and the parts that interact with PGaas and RPaaS.

Start it first: [monitoring/setup.md](setup.md). Problems: [monitoring/troubleshooting.md](troubleshooting.md). Dashboard queries: [queries.md](queries.md). Code: [`code/monitoring/`](../../code/monitoring) (the metrics/logging code and the Prometheus job).

## How data flows

```
your app ──/actuator/prometheus or /metrics──► Prometheus ─┐
                                                           ├─► Grafana :3000
your app ──stdout (label) or app-logs/<app>/*.log──► Alloy ─► Loki ─┘
```

Prometheus **pulls** every 15 s. Alloy only collects containers labelled `monitoring.logs=true`, plus files under `app-logs/`. Both keep data for 15 days.

## App in Docker

1. Join the network and add the label (both compose files in `code/` already do):

   ```yaml
   services:
     orders-service:
       labels:
         monitoring.logs: "true"
       networks: [default, monitoring]
   networks:
     monitoring:
       external: true
       name: monitoring-infrastructure_monitoring
   ```

2. Scrape job in `monitoring-infrastructure/prometheus/prometheus.yml`:

   ```yaml
     - job_name: orders-service
       metrics_path: /actuator/prometheus     # Spring Boot; omit for Node
       static_configs:
         - targets: ["orders-service:8081"]   # Node: "orders-service:3001"
   ```

3. `curl -X POST http://localhost:9090/-/reload`

The monitoring stack must be started **before** your app, because it creates the network.

## App on the host

1. Listen on `0.0.0.0` (both `code/` samples do).
2. Log JSON to `~/Work/monitoring-infrastructure/app-logs/orders-service/app.log` — the folder name becomes the `app` label.
   - Spring Boot: `logging.structured.format.file: ecs` and `logging.file.name: <that path>`
   - Node: `LOG_FILE=<that path> node app.js`
3. If the host has a firewall (ufw), let the monitoring network reach the app's port:

   ```bash
   SUBNET=$(docker network inspect monitoring-infrastructure_monitoring -f '{{range .IPAM.Config}}{{.Subnet}}{{end}}')
   sudo ufw allow from "$SUBNET" to any port 8081 proto tcp      # 3001 for Node
   ```

4. Scrape job target: `host.docker.internal:8081` (Node: `:3001`), then reload.

## Verify

| # | Check | Expected |
|---|---|---|
| 1 | `curl localhost:8081/actuator/prometheus` (Node `:3001/metrics`) | Metric lines |
| 2 | http://localhost:9090/targets | `orders-service` **UP** |
| 3 | Prometheus: `up{job="orders-service"}` | `1` |
| 4 | Grafana → Explore → Loki: `{container="orders-service"}` / `{app="orders-service"}` | Log lines |
| 5 | Grafana → Dashboards → Infrastructure → **Container Logs** | App in the picker |

## Dashboards

Import via **Dashboards → New → Import**:

| Stack | ID |
|---|---|
| Spring Boot / JVM | 4701, 12900 |
| Node.js | 11159 |

To keep your own dashboard with the platform, export it (**Share → Export → Save to file**) into `monitoring-infrastructure/grafana/dashboards/` and open a PR there. Grafana loads it within 30 s.

A useful per-app dashboard row:

| Panel | Source |
|---|---|
| Up | `up{job="orders-service"}` |
| Requests/sec, p95, 5xx | see [Spring Boot](queries.md#spring-boot) / [Node](queries.md#nodejs) |
| DB pool (Spring) | `hikaricp_connections_active`, `hikaricp_connections_pending` |
| Error logs | Loki: `{container="orders-service"} \| json \| log_level="ERROR"` (pino: `level="50"`) |
| Links | Text panel with the PGaas URL (`localhost:8090/?server=orders-service`) and the RPaaS application page |

## Releases and monitoring

- Screenshot the dashboard after DEV and QA deploys: that's your RPaaS evidence ([RPaaS](../rpaas/README.md#3-upload-evidence)).
- During the prod release window, keep the dashboard open on *Last 30 minutes* and compare against the previous release.
- Tag metrics with the version so Grafana shows when it changed, and so it matches the RPaaS release:
  - Spring Boot: `management.metrics.tags.version: "@project.version@"` in `application.yml` (filtered by `spring-boot-starter-parent`).
  - Node: `register.setDefaultLabels({ app: APP_NAME, version: require('./package.json').version })`.
