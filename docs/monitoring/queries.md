# Queries for app dashboards

PromQL (Prometheus) and LogQL (Loki) for an app onboarded with the files in [`code/`](../../code). Replace `orders-service` with your app's job name.

## Spring Boot

| Panel | PromQL |
|---|---|
| Requests/sec | `sum(rate(http_server_requests_seconds_count{job="orders-service"}[5m]))` |
| p95 latency | `histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket{job="orders-service"}[5m])))` |
| 5xx/sec | `sum(rate(http_server_requests_seconds_count{job="orders-service",status=~"5.."}[5m]))` |
| JVM heap used | `sum(jvm_memory_used_bytes{job="orders-service",area="heap"})` |
| DB pool active vs max | `hikaricp_connections_active{job="orders-service"}` / `hikaricp_connections_max{job="orders-service"}` |
| Threads waiting for a DB connection | `hikaricp_connections_pending{job="orders-service"}` |
| Error logs/min (Loki) | `sum(count_over_time({container="orders-service"} \| json \| log_level="ERROR" [1m]))` |

Ready-made Grafana dashboards: **4701** (JVM Micrometer) and **12900** (Spring Boot statistics) via Dashboards → New → Import.

The Hikari pool metrics in Grafana and PGaas's **Sessions** view are two sides of the same thing: Grafana shows how the app uses its pool, PGaas shows what those connections are doing inside Postgres.

## Node.js

| Panel | PromQL |
|---|---|
| Requests/sec | `sum(rate(http_requests_total{job="orders-service"}[5m]))` |
| p95 latency | `histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket{job="orders-service"}[5m])))` |
| 5xx/sec | `sum(rate(http_requests_total{job="orders-service",status=~"5.."}[5m]))` |
| Event loop lag p99 | `nodejs_eventloop_lag_p99_seconds{job="orders-service"}` |
| Heap used | `nodejs_heap_size_used_bytes{job="orders-service"}` |
| Error logs/min (Loki) | `sum(count_over_time({container="orders-service"} \| json \| level="50" [1m]))` |

pino writes numeric levels: `50` error, `40` warn, `30` info. Ready-made Grafana dashboard: **11159** (Node.js application).
