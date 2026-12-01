# Start monitoring-infrastructure

Start it **before** your app and before the other platforms: it creates the Docker network (`monitoring-infrastructure_monitoring`) your app joins.

```bash
cd ~/Work/monitoring-infrastructure
./monitoring.sh start          # waits until every service is healthy
```

| | |
|---|---|
| Grafana | http://localhost:3000 (`admin` / `admin`, change via `.env`) |
| Prometheus targets | http://localhost:9090/targets |
| Alloy pipelines | http://localhost:12345 |

Stop with `./monitoring.sh stop` (data is kept). Next: [connect your app](README.md).
