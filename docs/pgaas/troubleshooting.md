# PGaas troubleshooting

| Problem | Fix |
|---|---|
| Server not listed | `pgaas-servers.yml` is read at startup — restart PGaas. Check `PGAAS_SERVERS_FILE` if you run the jar from another folder |
| Server card **down**: `Connection refused` | PGaas runs on the host: use `localhost:<published port>`, not the container name |
| `password authentication failed for user "pgaas_reader"` | Role not created in this database, or wrong password in the yml |
| Database shows **no access** | `GRANT CONNECT ON DATABASE <db> TO pgaas_reader` |
| Sessions table only shows PGaas | Grant `pg_monitor` to `pgaas_reader` |
