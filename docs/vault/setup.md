# Start vault-manager next to the other platforms

vault-manager's defaults clash with RPaaS: its API is on **8080** (RPaaS's ServiceNow mock) and its UI on **5173** (RPaaS's web app). Next to the other platforms, run it on **8085** and **5175**. Its Postgres stays on **5434**.

`scripts/vault.sh` has those ports fixed, so start the pieces by hand:

```bash
cd ~/Work/vault-manager
docker compose up -d                                              # Postgres :5434

cd backend && ./mvnw package -DskipTests                          # once, or after changes
PORT=8085 java -jar target/vault-manager-*.jar                    # API http://localhost:8085

# second terminal
cd ~/Work/vault-manager/frontend && npm install
VAULT_API_TARGET=http://localhost:8085 VITE_PUBLIC_VAULT_URL=http://localhost:8085 \
  npx vite --port 5175 --strictPort                               # UI http://localhost:5175
```

| | |
|---|---|
| Admin UI | http://localhost:5175, `admin` / `Admin@123` (dummy; change it on the Account page) |
| API health | `curl localhost:8085/actuator/health` |
| Postgres | `localhost:5434`, database `vault` |

If RPaaS isn't running, `scripts/vault.sh start` with its defaults works too. Then use `VAULT_URL=http://localhost:8080` everywhere below.

On first start the vault seeds a demo app `order-service` with dummy secrets and credentials (`order-service-dev` / `dummy-dev-client-secret`), handy for a first test:

```bash
curl -s "localhost:8085/api/v1/secrets?keys=DB_URL" \
  -H "X-Vault-Client-Id: order-service-dev" -H "X-Vault-Client-Secret: dummy-dev-client-secret"
```

Next: [put your app's secrets in the vault](README.md#1-put-your-apps-secrets-in-the-vault).
