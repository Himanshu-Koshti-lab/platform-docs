# PGaas: watch your app's database

PGaas is a **read-only** console for PostgreSQL. Once your app's database is registered, you get its health, size, connection count, cache hit rate, sessions, settings, and every table with schema, sizes, scans and recent operations — without giving anyone write access.

Start it first: [pgaas/setup.md](setup.md). Problems: [pgaas/troubleshooting.md](troubleshooting.md). Code: [`code/pgaas/`](../../code/pgaas) (the read-only SQL role and the PGaas server entry).

PGaas never writes: every pool is read-only at the JDBC and session level, and it only runs fixed queries. Still, give it a role that cannot write either.

Works the same for Spring Boot and Node apps — PGaas talks to Postgres, not to your app.

## 1. Create a read-only role in your database

[`code/pgaas/db-readonly-role.sql`](../../code/pgaas/db-readonly-role.sql):

```sql
CREATE ROLE pgaas_reader LOGIN PASSWORD 'change-me';
ALTER ROLE pgaas_reader SET default_transaction_read_only = on;
GRANT CONNECT ON DATABASE orders TO pgaas_reader;
GRANT pg_monitor TO pgaas_reader;      -- lets it see every session and stat view
GRANT USAGE ON SCHEMA public TO pgaas_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO pgaas_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO pgaas_reader;
```

Run it as the database owner:

```bash
# Postgres in Docker
docker exec -i orders-db psql -U orders -d orders < code/pgaas/db-readonly-role.sql

# Any other Postgres
psql "postgres://orders@<host>:5435/orders" -f code/pgaas/db-readonly-role.sql
```

`pg_monitor` is what makes the **Sessions** and **Recent ops** views complete; without it PGaas only sees its own sessions.

## 2. Register the server

Edit `~/Work/PGaas/pgaas-servers.yml` (copy `pgaas-servers.example.yml` if it doesn't exist; the file is git-ignored because it holds passwords). Add an entry ([code](../../code/pgaas/pgaas-servers.yml)):

```yaml
pgaas:
  servers:
    - id: orders-service                              # same name as the app
      url: jdbc:postgresql://localhost:5435/orders
      username: pgaas_reader
      password: change-me
```

- `id` is used in URLs (`?server=orders-service`); use the app name.
- `url` is from PGaas's point of view. PGaas runs on the host, so a Postgres in Docker is `localhost:<published port>`.
- Restart PGaas (`Ctrl+C`, then `./mvnw spring-boot:run` in `PGaas/backend`) to load the file.

## 3. Use it

| View | URL | What to look at for your app |
|---|---|---|
| Dashboard | http://localhost:8090/?server=orders-service | Server **up**, version, connections, size, cache hit rate, rollbacks, deadlocks |
| Info | `…/?server=orders-service&db=orders#info` | **Sessions**: your app's connections (Spring: Hikari pool; Node: `application_name`), what each is running and for how long |
| Tables | `…/?server=orders-service&db=orders#tables` | Row counts, table vs index size, dead rows (vacuum health), seq vs index scans (missing indexes) |

The view is in the URL, so you can link it from a ticket or from the RPaaS release notes.

API, for scripts:

```bash
curl -s 'localhost:8090/api/status?server=orders-service&db=orders'
curl -s 'localhost:8090/api/tables?server=orders-service&db=orders'
```

## What to watch

| Symptom in PGaas | Usually means | Cross-check in Grafana |
|---|---|---|
| Many `idle in transaction` sessions | App opens transactions and doesn't close them | Spring: `hikaricp_connections_active` stays high |
| Sessions ≈ app's pool max, constantly | Pool too small or slow queries | Spring: `hikaricp_connections_pending > 0` |
| High seq scans on a large table | Missing index | p95 latency of the endpoint that reads it |
| Dead rows growing, old last vacuum | Autovacuum falling behind on a hot table | — |
| Cache hit rate < 99% | Working set larger than `shared_buffers` | — |

## Multiple environments

Add one entry per environment, with the environment in the id:

```yaml
    - id: orders-service-dev
      url: jdbc:postgresql://localhost:5435/orders
      ...
    - id: orders-service-qa
      url: jdbc:postgresql://qa-db.internal:5432/orders
      ...
```

A server that is down doesn't break PGaas — its card shows **down** with the error.
