# Troubleshooting

## App

| Problem | Fix |
|---|---|
| Spring Boot: `Port 8080 was already in use` | RPaaS's ServiceNow mock is on 8080. Set `server.port: 8081` |
| Node app on 3000 conflicts | Grafana uses 3000. Use 3001 |
| App Postgres won't start: port 5432 in use | RPaaS Postgres is on 5432, PGaas demo on 5433, vault-manager on 5434. Publish yours on 5435 |
| `network monitoring-infrastructure_monitoring not found` | Start monitoring first: `~/Work/monitoring-infrastructure/monitoring.sh start` |

## Per platform

- [vault-manager](vault/troubleshooting.md)
- [Monitoring](monitoring/troubleshooting.md)
- [PGaas](pgaas/troubleshooting.md)
- [RPaaS](rpaas/troubleshooting.md)
