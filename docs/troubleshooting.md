# Troubleshooting

## App

| Problem | Fix |
|---|---|
| Spring Boot: `Port 8080 was already in use` | RPaaS's ServiceNow mock is on 8080. Set `server.port: 8081` |
| Node app on 3000 conflicts | Grafana uses 3000. Use 3001 |
| App Postgres won't start: port 5432 in use | RPaaS Postgres is on 5432, PGaas demo on 5433, vault-manager on 5434. Publish yours on 5435 |
| `network monitoring-infrastructure_monitoring not found` | Start monitoring first: `~/Work/monitoring-infrastructure/monitoring.sh start` |

## vault-manager

| Problem | Fix |
|---|---|
| `Vault returned HTTP 401` | Wrong client id/secret, or credential disabled or revoked |
| `Secrets missing in vault: [X]` | Key not in **this** environment's tab, or different case |
| `HttpConnectTimeoutException` / `ETIMEDOUT` from a container | Host firewall: `sudo ufw allow from 172.16.0.0/12 to any port 8085 proto tcp` |
| `Connection refused` from a container | `VAULT_URL` must be `http://host.docker.internal:8085`, not `localhost` |
| Vault won't start: port 8080 in use | RPaaS's ServiceNow mock is on 8080: start the vault with `PORT=8085` |

More in [vault-manager → Troubleshooting](vault.md#troubleshooting).

## Monitoring

| Problem | Fix |
|---|---|
| Target DOWN: `connection refused` | App isn't on that port or listens only on `127.0.0.1` — bind `0.0.0.0` |
| Target DOWN: `context deadline exceeded` (host app) | Firewall blocks Docker → host. Allow the monitoring subnet ([how](monitoring.md#app-on-the-host)) |
| Target DOWN: `no such host` | Container isn't on `monitoring-infrastructure_monitoring`, or the name in `targets` differs from `container_name` |
| Target DOWN: `404` | Wrong `metrics_path`: Spring is `/actuator/prometheus`; Node is `/metrics` (default) |
| Spring: `/actuator/prometheus` is 404 | `micrometer-registry-prometheus` missing, or `prometheus` not in `management.endpoints.web.exposure.include` |
| No logs in Loki (Docker) | Missing label `monitoring.logs=true`; recreate the container after adding it (`docker compose up -d`) |
| No logs in Loki (host) | File must be under `app-logs/<app>/` and end in `.log` |
| Logs arrive but `\| json` finds no fields | App logs plain text — enable ECS (Spring) / pino (Node) |
| Prometheus too many series | A label holds IDs or raw URLs. Use route patterns only |

## PGaas

| Problem | Fix |
|---|---|
| Server not listed | `pgaas-servers.yml` is read at startup — restart PGaas. Check `PGAAS_SERVERS_FILE` if you run the jar from another folder |
| Server card **down**: `Connection refused` | PGaas runs on the host: use `localhost:<published port>`, not the container name |
| `password authentication failed for user "pgaas_reader"` | Role not created in this database, or wrong password in the yml |
| Database shows **no access** | `GRANT CONNECT ON DATABASE <db> TO pgaas_reader` |
| Sessions table only shows PGaas | Grant `pg_monitor` to `pgaas_reader` |

## RPaaS

| Problem | Fix |
|---|---|
| Import says invalid `id` | Lowercase letters, digits, dashes; not a reserved id |
| Import skips the app | It already exists — use `--replace` |
| Release refused: window already started | The window must start in the future in the release's timezone |
| **Raise RFC** disabled | Upload both DEV and QA evidence. Apps without a `prod` environment don't get an RFC |
| Approvers can't be chosen | Need two different active users, neither of them you |
| `/api/health/servicenow` 503 | ServiceNow mock not running: `npm run up` in RPaaS |
