# Start PGaas

Needs PGaas **0.9.0** or newer (the version with logins).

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
| **admin** | Also Users, **Managed databases**, and `/actuator/metrics` |

Passwords are at least 12 characters. Five wrong tries lock a login for 15 minutes; an admin's password
reset unlocks it at once.

## Stop

`Ctrl+C` for the backend and `docker compose stop` for the demo Postgres.

## In kind instead

PGaas can also run in the local kind cluster, with managed-database provisioning turned on:

```bash
cd ~/Work/PGaas
make deploy          # build, load into kind, apply deploy/
make port-forward    # http://localhost:8102
make admin-password  # the first admin's password (login "admin")
```

In kind PGaas can't reach `localhost:5435` on your laptop, so the guides here assume PGaas runs on the
host. See the [PGaas README](https://github.com/Himanshu-Koshti-lab/PGaas#kubernetes-kind) for the rest.

Next: [add your app's database](README.md).
