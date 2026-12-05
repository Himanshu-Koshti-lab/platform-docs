# PGaas: watch your app's database

PGaas is a **read-only** console for PostgreSQL. Once your app's database is registered, you get its health, size, connection count, cache hit rate, sessions, settings, and every table with schema, sizes, scans and recent operations — without giving anyone write access.

Start it first: [pgaas/setup.md](setup.md). Problems: [pgaas/troubleshooting.md](troubleshooting.md). Code: [`code/pgaas/`](../../code/pgaas) (the read-only SQL role and the PGaas server entry).

PGaas never writes: every pool is read-only at the JDBC and session level, and it only runs fixed queries. Still, give it a role that cannot write either.

Works the same for Spring Boot and Node apps — PGaas talks to Postgres, not to your app.

**You need a PGaas login.** Since 0.9.0 every page and API call except the login page needs a signed-in user. Ask the PGaas admin for a **viewer** login (admins add them under **Users**, see [setup](setup.md#logins-for-your-team)).

**Two ways in:**

| Your app's database | Do |
|---|---|
| You run it yourself (the `orders-db` container in `code/`) | [§1](#1-create-a-read-only-role-in-your-database) and [§2](#2-register-the-server) below |
| PGaas creates it for you (**Managed databases**) | [§4](#4-or-let-pgaas-create-the-database) |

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
- Restart PGaas (`Ctrl+C`, then `./mvnw spring-boot:run` in `PGaas/backend`) to load the file. `PGAAS_ADMIN_PASSWORD` isn't needed again once the first admin exists.

## 3. Use it

| View | URL | What to look at for your app |
|---|---|---|
| Dashboard | http://localhost:8090/?server=orders-service | Server **up**, version, connections, size, cache hit rate, rollbacks, deadlocks |
| Info | `…/?server=orders-service&db=orders#info` | **Sessions**: your app's connections (Spring: Hikari pool; Node: `application_name`), what each is running and for how long |
| Tables | `…/?server=orders-service&db=orders#tables` | Row counts, table vs index size, dead rows (vacuum health), seq vs index scans (missing indexes) |

The view is in the URL, so you can link it from a ticket or from the RPaaS release notes.

API, for scripts. The API needs a session: get the CSRF cookie, sign in with it, then reuse the cookie jar:

```bash
jar=$(mktemp)
curl -s -c "$jar" localhost:8090/api/auth/csrf > /dev/null
xsrf=$(awk '$6 == "XSRF-TOKEN" {print $7}' "$jar")
curl -s -b "$jar" -c "$jar" -H "X-XSRF-TOKEN: $xsrf" -H 'Content-Type: application/json' \
  -d '{"username":"<you>","password":"<your password>"}' localhost:8090/api/auth/login > /dev/null

curl -s -b "$jar" 'localhost:8090/api/status?server=orders-service&db=orders'
curl -s -b "$jar" 'localhost:8090/api/tables?server=orders-service&db=orders'
rm -f "$jar"
```

Without a session the API answers `401`. Only `/actuator/health` and its probes are open, so a plain `curl localhost:8090/actuator/health` still works for health checks.

## 4. Or let PGaas create the database

If PGaas runs with provisioning on (it is on in kind, off in the local `docker compose` setup), a PGaas **admin** can create the app's database instead of you running one:

1. **Managed databases** in the top bar → app name `orders-service`, environment `dev`.
2. PGaas creates a database and an owner login named `<app>-<env>-<admin>-db`, for example `orders-service-dev-alice-db`. Asking again for the same app and environment returns the same database.
3. The list shows its connection details: endpoint, login, password and a JDBC URL (plus a "from your laptop" address in kind, opened by `make db-port-forward` in `PGaas/`).

Then wire it into the app the usual way:

| Value | Where it goes |
|---|---|
| Endpoint / JDBC URL, database name | Plain config: `DB_URL` (Spring) or `DB_HOST`/`DB_PORT`/`DB_NAME` (Node) |
| Login | `DB_USER` in the vault |
| Password | `DB_PASSWORD` in the vault ([vault guide](../vault/README.md#1-put-your-apps-secrets-in-the-vault)). Don't paste it into `.env` or a ticket |

Managed databases live on a Postgres that PGaas already watches (in kind), and PGaas grants its reader login `CONNECT` on each new one, so it shows up on the dashboard without §1 or §2. Viewers can't create databases: app teams will get theirs through a registry file in the PGaas repo, which isn't released yet. Until then, ask a PGaas admin.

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
