# Onboard a Spring Boot project

End to end: secrets from vault-manager, metrics and logs into monitoring, the database into PGaas, and releases into RPaaS. The example app is **`orders-service`** on port **8081** with its own Postgres on **5435**. Replace these with your app's values.

Before you start, the platforms (including vault-manager) must be running: see [Start the platforms](getting-started.md).

---

## 1. Dependencies

Add to `pom.xml` ([template](../templates/springboot/pom-dependencies.xml)):

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>
<dependency>
    <groupId>io.micrometer</groupId>
    <artifactId>micrometer-registry-prometheus</artifactId>
    <scope>runtime</scope>
</dependency>
<dependency>
    <groupId>org.postgresql</groupId>
    <artifactId>postgresql</artifactId>
    <scope>runtime</scope>
</dependency>
```

Gradle:

```groovy
implementation 'org.springframework.boot:spring-boot-starter-actuator'
runtimeOnly 'io.micrometer:micrometer-registry-prometheus'
runtimeOnly 'org.postgresql:postgresql'
```

## 2. `application.yml`

Full file: [`templates/springboot/application.yml`](../templates/springboot/application.yml). The parts that matter:

```yaml
vault:                                   # step 3; read by VaultEnvironmentPostProcessor
  enabled: ${VAULT_ENABLED:true}
  url: ${VAULT_URL:http://localhost:8085}
  client-id: ${VAULT_CLIENT_ID}
  client-secret: ${VAULT_CLIENT_SECRET}
  keys: DB_USER,DB_PASSWORD

spring:
  application:
    name: orders-service                 # the one name used everywhere
  datasource:
    url: ${DB_URL:jdbc:postgresql://localhost:5435/orders}   # config, not a secret
    username: ${DB_USER:orders}                  # from the vault when enabled
    password: ${DB_PASSWORD:orders-dev-password} # from the vault when enabled
    hikari:
      pool-name: orders-service-pool     # shows up in metrics (hikaricp_*{pool=...})

server:
  address: 0.0.0.0                       # reachable from Docker
  port: ${PORT:8081}                     # NOT 8080: RPaaS's ServiceNow mock uses it

management:
  endpoints:
    web:
      exposure:
        include: health,info,prometheus  # /actuator/prometheus
  metrics:
    tags:
      application: ${spring.application.name}
    distribution:
      percentiles-histogram:
        http.server.requests: true       # p95/p99 latency in Grafana

logging:
  structured:
    format:
      console: ecs                       # JSON lines to stdout (Spring Boot 3.4+)
```

Spring Boot older than 3.4: use `logstash-logback-encoder` in `logback-spring.xml` for JSON, or keep plain-text logs (they still reach Loki; you just can't filter by field).

Check it (without the vault for now; step 3 turns it on):

```bash
VAULT_ENABLED=false ./mvnw spring-boot:run
curl -s localhost:8081/actuator/health
curl -s localhost:8081/actuator/prometheus | grep -m3 http_server_requests
```

## 3. Secrets: vault-manager

1. Copy [`templates/springboot/VaultEnvironmentPostProcessor.java`](../templates/springboot/VaultEnvironmentPostProcessor.java) into your project and fix its package. No new dependency: it uses the JDK HTTP client and Spring Boot's JSON parser. On Boot 3.x, swap the one import as its comment says.
2. Register it in `src/main/resources/META-INF/spring.factories`:

   ```properties
   org.springframework.boot.EnvironmentPostProcessor=com.example.orders.vault.VaultEnvironmentPostProcessor
   # Boot 3.x: org.springframework.boot.env.EnvironmentPostProcessor=...
   ```

3. In the vault UI (http://localhost:5175), create `orders-service`, add `DB_USER` and `DB_PASSWORD` in the **DEV** tab, and generate a client credential.
4. Put the three values in a git-ignored `.env`:

   ```bash
   VAULT_URL=http://localhost:8085
   VAULT_CLIENT_ID=orders-service-dev-<hex>
   VAULT_CLIENT_SECRET=<shown once>
   ```

5. Run: `set -a; . ./.env; set +a; ./mvnw spring-boot:run`.

The vault's values become the highest-priority property source before the context starts, so `${DB_PASSWORD}` resolves from the vault with no other code change. If the vault is down, the credential is wrong or a key is missing, the app refuses to start and says why. For tests, set `vault.enabled: false`. Full guide: [vault-manager](vault.md).

## 4. Run it with Docker (recommended)

Use [`templates/springboot/docker-compose.yml`](../templates/springboot/docker-compose.yml). It starts your app and its Postgres, labels the app for log collection, joins the monitoring network, and points the app at the vault on the host:

```yaml
services:
  orders-service:
    build: .
    container_name: orders-service
    ports: ["8081:8081"]
    environment:
      DB_URL: jdbc:postgresql://orders-db:5432/orders
      VAULT_URL: http://host.docker.internal:8085
      VAULT_CLIENT_ID: ${VAULT_CLIENT_ID}        # from the git-ignored .env
      VAULT_CLIENT_SECRET: ${VAULT_CLIENT_SECRET}
    extra_hosts: ["host.docker.internal:host-gateway"]
    labels:
      monitoring.logs: "true"            # Alloy collects this container's stdout
    networks: [default, monitoring]
    depends_on:
      orders-db: { condition: service_healthy }

  orders-db:
    image: postgres:17-alpine
    ports: ["5435:5432"]                 # PGaas reaches it on localhost:5435
    ...

networks:
  monitoring:
    external: true
    name: monitoring-infrastructure_monitoring
```

A minimal `Dockerfile` for the app:

```dockerfile
FROM eclipse-temurin:25-jre
COPY target/*.jar /app/app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
```

```bash
./mvnw clean package -DskipTests
docker compose up -d --build
```

On a host with ufw, open port 8085 to Docker first, or the app can't reach the vault and won't start: see [vault → App in Docker](vault.md#6-app-in-docker).

Running on the host instead (`./mvnw spring-boot:run`)? See [Monitoring → App on the host](monitoring.md#app-on-the-host).

## 5. Monitoring: register the scrape job

In `~/Work/monitoring-infrastructure/prometheus/prometheus.yml`, under `scrape_configs` ([template](../templates/platform/prometheus-job.yml)):

```yaml
  - job_name: orders-service
    metrics_path: /actuator/prometheus
    static_configs:
      - targets: ["orders-service:8081"]      # on the host: "host.docker.internal:8081"
        labels:
          env: dev
```

```bash
curl -X POST http://localhost:9090/-/reload
```

Logs need no step: Alloy picks up the labeled container within seconds. Verify and add dashboards: [Monitoring](monitoring.md).

## 6. PGaas: watch the app's database

Create a read-only role in your database ([template](../templates/platform/db-readonly-role.sql)):

```bash
docker exec -i orders-db psql -U orders -d orders < ~/Work/platform-docs/templates/platform/db-readonly-role.sql
```

Add the server to `~/Work/PGaas/pgaas-servers.yml` and restart PGaas. Details: [PGaas](pgaas.md).

## 7. RPaaS: register the app and its first release

Fill in [`templates/platform/rpaas-application.json`](../templates/platform/rpaas-application.json) and import it:

```bash
cd ~/Work/RPaaS
npm run db:import -- ~/Work/<your-project>/rpaas/orders-service.json
```

Then create a release, upload DEV/QA evidence, and raise the RFC. Details: [RPaaS](rpaas.md).

## 8. Verify

Run through the [checklist](checklist.md). The short version:

| Check | Where | Expected |
|---|---|---|
| Target is UP | http://localhost:9090/targets | `orders-service` **UP** |
| Secrets | vault UI → **Audit log** (http://localhost:5175) | `SECRETS_READ` by `orders-service-dev-…` at the app's start time |
| Metrics | Prometheus: `up{job="orders-service"}` | `1` |
| Logs | Grafana → Explore → Loki: `{container="orders-service"}` | Recent JSON lines |
| Database | http://localhost:8090/?server=orders-service | Server card **up**, `orders` database with tables |
| Release | http://localhost:5173/orders-service/release/v1.1.0 | Release page with progress tracker |

## Useful Spring Boot metrics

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
