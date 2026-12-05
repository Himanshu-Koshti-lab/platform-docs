# PGaas troubleshooting

| Problem | Fix |
|---|---|
| Server not listed | `pgaas-servers.yml` is read at startup — restart PGaas. Check `PGAAS_SERVERS_FILE` if you run the jar from another folder |
| Server card **down**: `Connection refused` | PGaas runs on the host: use `localhost:<published port>`, not the container name |
| `password authentication failed for user "pgaas_reader"` | Role not created in this database, or wrong password in the yml |
| A database is missing (the Databases heading says *N hidden*) | PGaas can't connect to it, so it hides it: `GRANT CONNECT ON DATABASE <db> TO pgaas_reader` |
| Sessions table only shows PGaas | Grant `pg_monitor` to `pgaas_reader` |
| PGaas won't start: `No PGaas users yet: set PGAAS_ADMIN_PASSWORD` | First start with an empty metadata database: start once with `PGAAS_ADMIN_PASSWORD='<12+ chars>'` |
| PGaas won't start: `database "pgaas_meta" does not exist` | Postgres volume from before 0.9.0: `docker exec -i pgaas-postgres psql -U pgaas_admin -d pgaas < db/metadata.sql` |
| API returns `401` | No session: sign in first with [`pgaas-login.sh`](README.md#3-use-it) |
| Sign-in answers `400 plaintext_password` | Since 0.13.0 passwords must be encrypted: use [`pgaas-login.sh`](README.md#3-use-it) instead of a plain `curl` |
| Sign-in answers `400`: challenge expired or already used | A nonce is valid once, for 60 s: fetch a new `/api/auth/challenge` for every sign-in |
| Sign-in says `Secure sign-in needs HTTPS (or localhost)` | The browser encrypts the password with Web Crypto, which works only over HTTPS or on `localhost`: open PGaas through `localhost` (port-forward) or HTTPS |
| API returns `403` on a `POST` | Missing CSRF header: send the `XSRF-TOKEN` cookie's value as `X-XSRF-TOKEN` |
| Login says locked | Five wrong passwords: wait 15 minutes, or ask an admin to reset the password |
| No **Managed databases**, **Registry** or **Users** in the top bar | Your login is a viewer, or provisioning is off |

## Registry and pgaas-agent

| Problem | Fix |
|---|---|
| Entry missing on the Registry screen | The PR isn't merged yet (kind reads `main`), or PGaas hasn't polled: wait 2 minutes or click **sync now** |
| Entry reported as a problem on the Registry screen | Bad `app` (lowercase words joined by `-`, up to 30 chars), `env` not one of `dev`/`qa`/`stage`/`prod`, a `url` that isn't `http(s)://host[:port][/path]`, or the same app and env listed twice |
| Agent log: `PGaas answered 401` or `403` | Wrong or revoked token (issue a new one, update the `<app>-pgaas-token` Secret, restart the agent), or the entry isn't in the registry yet. The agent retries every minute |
| Agent log: `503` right after PGaas started | PGaas hasn't read the registry yet; the agent retries by itself |
| App pods stuck in `CreateContainerConfigError` | Secret `<app>-db` not written yet: check the agent's log and `GET /status`, and the Registry screen's delivery column |
| Delivery **Failed** on the Registry screen | PGaas couldn't reach the entry's `url`: the agent's Service name or namespace doesn't match the registry entry. Fix, then **resend** |
| Agent answers `401` to PGaas | Token in the agent's Secret isn't the one issued for this entry |
| App can't log in after a **delete** | The next request made a new database with new credentials; restart the app so it reads the new Secret |
