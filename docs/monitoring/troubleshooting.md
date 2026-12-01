# Monitoring troubleshooting

| Problem | Fix |
|---|---|
| Target DOWN: `connection refused` | App isn't on that port or listens only on `127.0.0.1` — bind `0.0.0.0` |
| Target DOWN: `context deadline exceeded` (host app) | Firewall blocks Docker → host. Allow the monitoring subnet ([how](README.md#app-on-the-host)) |
| Target DOWN: `no such host` | Container isn't on `monitoring-infrastructure_monitoring`, or the name in `targets` differs from `container_name` |
| Target DOWN: `404` | Wrong `metrics_path`: Spring is `/actuator/prometheus`; Node is `/metrics` (default) |
| Spring: `/actuator/prometheus` is 404 | `micrometer-registry-prometheus` missing, or `prometheus` not in `management.endpoints.web.exposure.include` |
| No logs in Loki (Docker) | Missing label `monitoring.logs=true`; recreate the container after adding it (`docker compose up -d`) |
| No logs in Loki (host) | File must be under `app-logs/<app>/` and end in `.log` |
| Logs arrive but `\| json` finds no fields | App logs plain text — enable ECS (Spring) / pino (Node) |
| Prometheus too many series | A label holds IDs or raw URLs. Use route patterns only |
