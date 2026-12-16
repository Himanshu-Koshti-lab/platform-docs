# PGaas: your app's database

PGaas does two things for your app:

* **Watch** a PostgreSQL database, read-only: health, size, connection count, cache hit rate, sessions, settings, and every table with schema, sizes, scans and recent operations, without giving anyone write access.
* **Hand out** a database (since 0.10.0): your app is listed in PGaas's registry file, and PGaas creates its database and delivers the credentials. In Kubernetes, [pgaas-agent](#4-get-a-database-from-the-registry-kubernetes) turns them into a Secret, so your app needs no code for it.

These guides follow PGaas **0.14.1**. Start it first: [pgaas/setup.md](setup.md). Problems: [pgaas/troubleshooting.md](troubleshooting.md). Code: [`code/pgaas/`](../../code/pgaas) (the read-only SQL role, the server entry, a registry entry, the pgaas-agent manifest and a login script).

The dashboards never write: every monitoring pool is read-only at the JDBC and session level, and runs only fixed queries. Still, give PGaas a role that cannot write either.

Works the same for Spring Boot and Node apps — PGaas talks to Postgres, not to your app.

**You need a PGaas login.** Every page and API call except the login page needs a signed-in user. Ask the PGaas admin for a **viewer** login (admins add them under **Users**, see [setup](setup.md#logins-for-your-team)). Since 0.13.0 passwords travel encrypted, so scripts sign in with [`pgaas-login.sh`](#3-use-it), not a plain `curl`.

**Three ways in:**

| Your app's database | Do |
|---|---|
| You run it yourself (the `orders-db` container in `code/`, app in Docker on your laptop) | [§1](#1-create-a-read-only-role-in-your-database) and [§2](#2-register-the-server) below |
| App in Kubernetes (kind): PGaas creates it, pgaas-agent delivers it | [§4](#4-get-a-database-from-the-registry-kubernetes). **The way for new apps in kind** |
| A PGaas admin creates it for you by hand (**Managed databases**) | [§5](#5-or-ask-an-admin-to-create-one) |

Databases from §4 and §5 show up on the dashboard by themselves: no read-only role, no server entry.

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

API, for scripts. The API needs a session, and since 0.13.0 PGaas refuses plain passwords (`400 plaintext_password`): the password is encrypted with a key and a single-use nonce from `GET /api/auth/challenge`, as the web UI does. [`code/pgaas/pgaas-login.sh`](../../code/pgaas/pgaas-login.sh) does that with `curl`, `jq` and `openssl`, and leaves the session in a cookie jar:

```bash
jar=$(mktemp)
PGAAS=http://localhost:8090 PGAAS_USER=<you> ~/Work/platform-docs/code/pgaas/pgaas-login.sh "$jar"   # asks for the password

curl -s -b "$jar" 'localhost:8090/api/status?server=orders-service&db=orders'
curl -s -b "$jar" 'localhost:8090/api/tables?server=orders-service&db=orders'
rm -f "$jar"
```

The password comes from the terminal or `PGAAS_PASSWORD`, never from the command line. `GET` calls need only the cookie; a `POST`/`PUT`/`DELETE` also sends the `XSRF-TOKEN` cookie's value as `X-XSRF-TOKEN`. Without a session the API answers `401`. Only `/actuator/health` and its probes are open, so a plain `curl localhost:8090/actuator/health` still works for health checks.

## 4. Get a database from the registry (Kubernetes)

For an app that runs in the kind cluster next to PGaas. Nobody clicks "create": your app is listed in the PGaas repo, and [pgaas-agent](https://github.com/Himanshu-Koshti-lab/PGaas/blob/main/agent/README.md) runs as a sidecar in your app's pod, asks PGaas for the database, checks the signed delivery and writes the credentials to a Secret. Your app reads that Secret as environment variables; its code does not change. TaskManager, RPaaS, Vault Manager, EDS, ERS, Falcon and Heimdall get their databases this way. Red Skull is the one exception: its agent is a Deployment of its own, because Red Skull's pod needs its own cluster-wide service account and a pod has only one.

```
pgaas-agent ──POST /api/v1/databases/orders-service/dev (app token)──▶ PGaas
pgaas-agent ◀── signed credentials, sent only to the url in the registry ── PGaas
pgaas-agent ──writes──▶ Secret orders-service-db
your app pods ◀── envFrom: orders-service-db   (they wait until it exists, then start)
```

1. **Registry entry, by pull request to PGaas.** Add your line to `registry/databases.json` ([code](../../code/pgaas/registry-entry.json)). The `url` is the agent's Service:

   ```json
   {"app": "orders-service", "env": "dev", "url": "http://orders-service-pgaas-agent.product-dev.svc.cluster.local:8080"}
   ```

   `app` is lowercase words joined by `-` (up to 30 characters), `env` one of `dev`, `qa`, `stage`, `prod`. One entry per app and environment. PGaas reads `main` every 2 minutes (or at once with **sync now** on its Registry screen). The entry is the access list: PGaas sends credentials only to this `url`.

2. **App token.** After the merge, a PGaas admin opens **Registry** and clicks **issue token**. It is shown once. Store it in your app's namespace (`product-dev` for a product app in dev, see [namespaces](../architecture.md#namespaces-in-kind)) without echoing it:

   ```bash
   read -rsp 'PGaas app token: ' t; echo
   kubectl -n product-dev create secret generic orders-service-pgaas-token --from-literal=PGAAS_TOKEN="$t"; unset t
   ```

3. **Add the agent as a sidecar.** Copy [`code/pgaas/pgaas-agent.yaml`](../../code/pgaas/pgaas-agent.yaml) into your `deploy/` folder: a ServiceAccount whose Role may write only your Secret, the Service PGaas delivers to (`publishNotReadyAddresses: true`), and your app's Deployment with the `pgaas-agent` init container (`restartPolicy: Always`) on port 9080. Already have a Deployment? Merge the parts marked ▶. Change `orders-service` to your app, and `PGAAS_ENV` if it isn't `dev`. Build the image once with `make agent-image` in `~/Work/PGaas`, then `kubectl apply -f deploy/`. Step by step, with the token and troubleshooting: [onboarding-walkthrough.md](onboarding-walkthrough.md).

4. **Point your app at the Secret** `orders-service-db`:

   ```yaml
   containers:
     - name: app
       envFrom:
         - secretRef: {name: orders-service-db}
   ```

   | Keys in the Secret | For |
   |---|---|
   | `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` | Spring Boot: picked up with no config (keep the PostgreSQL driver in the `pom.xml`) |
   | `DATABASE_URL` | Node.js and most other stacks: `new Pool({ connectionString: process.env.DATABASE_URL })` |
   | `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | `psql` and other libpq clients; `pg` reads these by itself too |

   Your app uses other variable names? Map single keys with `secretKeyRef` instead of `envFrom`, as Vault Manager does (`VAULT_DB_URL` from `SPRING_DATASOURCE_URL`).

The database is `<app>-<env>-host-request-db` (here `orders-service-dev-host-request-db`), and its owner login has the same name. In this path the database password lives in the Secret, not in the vault: don't copy it into vault-manager or `.env`. Check progress with `kubectl -n product-dev logs deploy/orders-service -c pgaas-agent` or the Registry screen in PGaas (database **Ready**, delivery **Delivered**).

**From your laptop**, for `psql` or running the app on the host against the same database: `make db-port-forward` in `~/Work/PGaas` opens the cluster's Postgres on `localhost:15432`, and the Secret has the login:

```bash
kubectl -n product-dev get secret orders-service-db -o jsonpath='{.data.PGPASSWORD}' | base64 -d
psql "postgresql://orders-service-dev-host-request-db@localhost:15432/orders-service-dev-host-request-db"
```

Removing your registry entry stops new requests and deliveries; it does not drop the database. To empty it or drop it, ask a PGaas admin to **wipe** (keeps database, login and password) or **delete** it (the next request creates a new, empty database; restart your app then). Neither can be undone.

Step by step with the sidecar layout, the token by hand or by script, and what to do when it is stuck: [onboarding-walkthrough.md](onboarding-walkthrough.md) (worked example: Heimdall).

No agent, or not in Kubernetes? The app can call the API and receive the signed POST itself: see the [registry guide](https://github.com/Himanshu-Koshti-lab/PGaas/blob/main/registry/README.md), with signature checks for Spring Boot and Node.js. The whole flow with diagrams, failures and retries: [database-setup.md](https://github.com/Himanshu-Koshti-lab/PGaas/blob/main/docs/database-setup.md).

## 5. Or ask an admin to create one

With provisioning on (it is on in kind, off in the local `docker compose` setup), a PGaas **admin** can create a database by hand, for example for a quick experiment:

1. **Managed databases** in the top bar → app name `orders-service`, environment `dev`.
2. PGaas creates a database and an owner login named `<app>-<env>-<admin>-db`, for example `orders-service-dev-alice-db`. Asking again for the same app and environment returns the same database.
3. The list shows its connection details: endpoint, login, password and a JDBC URL (plus a "from your laptop" address, `localhost:15432`, opened by `make db-port-forward` in `PGaas/`).

Then wire it into the app the usual way:

| Value | Where it goes |
|---|---|
| Endpoint / JDBC URL, database name | Plain config: `DB_URL` (Spring) or `DB_HOST`/`DB_PORT`/`DB_NAME` (Node) |
| Login | `DB_USER` in the vault |
| Password | `DB_PASSWORD` in the vault ([vault guide](../vault/README.md#1-put-your-apps-secrets-in-the-vault)). Don't paste it into `.env` or a ticket |

Viewers can't create databases; for an app that keeps running, use the registry (§4). Admins can also **wipe** or **delete** a managed database from the same list; both ask you to type its name.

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
