# PGaas troubleshooting

| Problem | Fix |
|---|---|
| Server not listed | `pgaas-servers.yml` is read at startup — restart PGaas. Check `PGAAS_SERVERS_FILE` if you run the jar from another folder |
| Server card **down**: `Connection refused` | PGaas runs on the host: use `localhost:<published port>`, not the container name |
| `password authentication failed for user "pgaas_reader"` | Role not created in this database, or wrong password in the yml |
| Database shows **no access** | `GRANT CONNECT ON DATABASE <db> TO pgaas_reader` |
| Sessions table only shows PGaas | Grant `pg_monitor` to `pgaas_reader` |
| PGaas won't start: `No PGaas users yet: set PGAAS_ADMIN_PASSWORD` | First start with an empty metadata database: start once with `PGAAS_ADMIN_PASSWORD='<12+ chars>'` |
| PGaas won't start: `database "pgaas_meta" does not exist` | Postgres volume from before 0.9.0: `docker exec -i pgaas-postgres psql -U pgaas_admin -d pgaas < db/metadata.sql` |
| API returns `401` | No session: sign in first (see the `curl` example in [the guide](README.md#3-use-it)) |
| API returns `403` on a `POST` | Missing CSRF header: send the `XSRF-TOKEN` cookie's value as `X-XSRF-TOKEN` |
| Login says locked | Five wrong passwords: wait 15 minutes, or ask an admin to reset the password |
| No **Managed databases** or **Users** in the top bar | Your login is a viewer, or provisioning is off |
