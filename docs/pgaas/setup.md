# Start PGaas

These guides follow PGaas **0.14.1** (logins since 0.9.0, the registry since 0.10.0, encrypted passwords since 0.13.0,
the new UI with a dark / light switch since 0.14.0). Pull `main` or check out the tag:

```bash
cd ~/Work/PGaas && git checkout v0.14.1
```

```bash
cd ~/Work/PGaas
docker compose up -d                                     # demo Postgres :5433, plus PGaas's metadata database
cd frontend && npm install && npm run build && cd ..     # UI into the backend
cd backend && PGAAS_ADMIN_PASSWORD='<at least 12 chars>' ./mvnw spring-boot:run   # http://localhost:8090
```

Open http://localhost:8090 and sign in as `admin` with that password.

* **`PGAAS_ADMIN_PASSWORD` is needed on the first start only.** It creates the first admin login; PGaas
  refuses to start without it while there are no logins. Later starts ignore it. Change the password by
  clicking your name at the top right.
* **Dev quick login** (0.13.0, development only): start with `PGAAS_DEV_QUICK_LOGIN=true` as well, and the
  login page lists `admin` with its password; a tap signs in. It disappears once that password is changed.
  Never turn it on where others can reach PGaas.
* **Upgrading from 0.9.0–0.13.0** needs only the new build: PGaas adds its new tables on start. Scripts that
  signed in with a plain password (before 0.13.0) must switch to [`pgaas-login.sh`](README.md#3-use-it).
* **Postgres volume from before 0.9.0?** It has no metadata database (logins and sessions live there).
  Add it without losing data:

  ```bash
  docker exec -i pgaas-postgres psql -U pgaas_admin -d pgaas < db/metadata.sql
  ```

PGaas reads extra servers from `PGaas/pgaas-servers.yml` at startup. You will add your app's database
there in [PGaas: watch your app's database](README.md#2-register-the-server).

## Logins for your team

Everything except the login page needs a signed-in user. As admin, open **Users** in the top bar and
add a login per person:

| Role | Gets |
|---|---|
| **viewer** | Every dashboard: servers, databases, Info, Tables. Give this to app teams |
| **admin** | Also Users, **Managed databases** (create, wipe, delete), **Registry** (app tokens), and `/actuator/metrics` |

Passwords are at least 12 characters. Five wrong tries lock a login for 15 minutes; an admin's password
reset unlocks it at once. The browser encrypts every password before sending it, so it never shows up in
DevTools, proxies or access logs.

## Stop

`Ctrl+C` for the backend and `docker compose stop` for the demo Postgres.

## In kind instead

PGaas can also run in the local kind cluster, with managed databases and the registry turned on. This is
the setup apps in kind get their databases from ([registry and pgaas-agent](README.md#4-get-a-database-from-the-registry-kubernetes)):

```bash
cd ~/Work/PGaas
make deploy          # build, load into kind, apply deploy/ (2 replicas)
make port-forward    # http://localhost:8102
make admin-password  # the first admin's password (login "admin")
make agent-image     # pgaas-agent:0.14.1 for apps to deploy next to them
make db-port-forward # the cluster's Postgres on localhost:15432, for psql or host runs
```

In kind PGaas reads the registry from `registry/databases.json` on GitHub `main`, so an entry counts only
once its pull request is merged. Dev quick login there:
on by default in the dev overlay; turn it off with `kubectl -n infra-dev set env deploy/pgaas PGAAS_DEV_QUICK_LOGIN=false`.

In kind PGaas can't reach `localhost:5435` on your laptop, so §1–§2 of the guide (watching your own
Postgres) assume PGaas runs on the host. See the [PGaas README](https://github.com/Himanshu-Koshti-lab/PGaas#kubernetes-kind) for the rest.

Next: [add your app's database](README.md).
