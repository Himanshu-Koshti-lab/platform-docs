# vault-manager troubleshooting

| Symptom | Fix |
|---|---|
| `Vault returned HTTP 401` | Wrong client id/secret, or the credential is disabled or revoked. Generate a new one if the secret is lost |
| `Secrets missing in vault: [X]` | Key not added in **this** environment's tab, or different case (keys are case-sensitive) |
| `Could not load secrets … Connection refused` | Vault not running, or wrong `VAULT_URL`. From Docker use `host.docker.internal:8085`, not `localhost` |
| Timeout from a container only (`HttpConnectTimeoutException`, `ETIMEDOUT`) | Host firewall: `sudo ufw allow from 172.16.0.0/12 to any port 8085 proto tcp` ([details](README.md#5-app-in-docker)) |
| Spring: `Could not resolve placeholder 'DB_PASSWORD'` | Post-processor not registered (check `spring.factories` and the interface name for your Boot version), or `vault.enabled=false` without the value set |
| Spring: `ClassNotFoundException … env.EnvironmentPostProcessor` | Boot 4 project using the Boot 3 interface name, or the other way round |
| App connects to the DB with the wrong password | The vault's dev `DB_PASSWORD` must match what the dev Postgres was created with |
| Vault UI on 5175 can't log in | Start it with `VAULT_API_TARGET=http://localhost:8085` so `/api` reaches the backend |
| Vault won't start: port 8080 in use | RPaaS's ServiceNow mock is on 8080: start the vault with `PORT=8085` ([setup](setup.md)) |
