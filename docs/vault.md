# vault-manager: secrets for your app

[vault-manager](https://github.com/Himanshu-Koshti-lab/vault-manager) stores key/value secrets per application and environment (`dev`, `qa`, `prod`). An admin writes them in the UI; your app reads them **once at startup** with a client id and client secret. Values are encrypted at rest (AES-256-GCM), the UI can never read them back, and every read is in the audit log.

With the vault, your app's repo, image and compose file hold only **one** secret, the vault client secret, instead of every password and API key.

The vault's own [consumer guide](https://github.com/Himanshu-Koshti-lab/vault-manager/blob/main/docs/consumer-integration.md) covers more languages and Kubernetes. This page is how it fits with the other platforms, with code in [`code/`](../code) checked against Spring Boot 3.5 and 4.2 and against Node.

```
 orders-service startup                                   vault-manager :8085
 ──────────────────────                                   ───────────────────
   POST /api/v1/secrets/fetch {"keys":["DB_USER","DB_PASSWORD"]}
   X-Vault-Client-Id:     orders-service-dev-<hex>   ──▶  checks the credential (BCrypt)
   X-Vault-Client-Secret: ••••••                          finds app + env from the credential
                                                          decrypts, writes an audit event
   {"secrets":{…},"missing":[]}                      ◀──
   → secrets become ${DB_PASSWORD} (Spring) / process.env.DB_PASSWORD (Node)
   → app starts; stops instead if the vault is down or a key is missing
```

---

## 1. Start vault-manager next to the other platforms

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

## 2. Put your app's secrets in the vault

In the admin UI:

1. **Applications → New**: `orders-service`. Use the same name as everywhere else (Prometheus job, PGaas id, RPaaS id).
2. Open the **DEV** tab and add the secrets:

   | Key | Dev value |
   |---|---|
   | `DB_USER` | `orders` |
   | `DB_PASSWORD` | the password your dev Postgres was created with (`orders-dev-password` in `code/`) |
   | `PAYMENT_API_KEY`, … | any other secret the app needs |

3. Under **Client credentials → Generate credential**. Copy the **client secret** now: it is shown once. The client id looks like `orders-service-dev-3f9a…`.
4. Repeat for **QA** and **PROD** with their own values and their own credential.

**What goes in the vault and what doesn't:**

| In the vault | Not in the vault |
|---|---|
| Passwords, API keys, signing keys, tokens | Hosts, ports, URLs, feature flags: normal config in `application.yml` / env |
| One set per environment | The vault client secret itself: it lives in a git-ignored `.env` or your deploy platform's secret store |

Keep URLs like `DB_URL` out of the vault: the vault's values win over env vars, so a vault `DB_URL` would stop you pointing the app at `orders-db` in Docker and `localhost:5435` on the host.

## 3. Give the app its three values

```bash
VAULT_URL=http://localhost:8085                  # in Docker: http://host.docker.internal:8085
VAULT_CLIENT_ID=orders-service-dev-3f9a…
VAULT_CLIENT_SECRET=<shown once in the UI>
```

Put them in a **git-ignored** `.env` in your project, starting from `.env.example` in [`code/springboot/`](../code/springboot/.env.example) or [`code/node/`](../code/node/.env.example) (add `.env` to `.gitignore`). Docker Compose reads it automatically; for host runs, `set -a; . ./.env; set +a`.

The environment comes from the credential, not the code: deploy the same build with the `-dev-` credential in dev and the `-prod-` one in prod.

## 4. Spring Boot

1. Copy [`code/springboot/VaultEnvironmentPostProcessor.java`](../code/springboot/VaultEnvironmentPostProcessor.java) into your project and fix the package. It needs no extra dependency: it uses the JDK HTTP client and Spring Boot's own JSON parser.
2. On **Spring Boot 3.x**, swap the import as the comment in the file says (Boot 4 moved `EnvironmentPostProcessor` to `org.springframework.boot`).
3. Register it: copy [`code/springboot/spring.factories`](../code/springboot/spring.factories) to `src/main/resources/META-INF/spring.factories`. It has the Boot 4 line active and the Boot 3 line commented out.

4. Configure it in `application.yml` (already in [`code/springboot/application.yml`](../code/springboot/application.yml)):

   ```yaml
   vault:
     enabled: ${VAULT_ENABLED:true}
     url: ${VAULT_URL:http://localhost:8085}
     client-id: ${VAULT_CLIENT_ID}           # no default: a missing env var is reported by name
     client-secret: ${VAULT_CLIENT_SECRET}
     keys: DB_USER,DB_PASSWORD               # only what this app needs

   spring:
     datasource:
       url: ${DB_URL:jdbc:postgresql://localhost:5435/orders}   # config, not from the vault
       username: ${DB_USER:orders}           # the vault's value wins; the default is for vault.enabled=false
       password: ${DB_PASSWORD:orders-dev-password}
   ```

5. Run:

   ```bash
   set -a; . ./.env; set +a
   ./mvnw spring-boot:run
   ```

Nothing else changes: `${…}`, `@Value` and `@ConfigurationProperties` resolve from the vault. If the vault is unreachable, the credential is wrong or a key is missing, the app stops at startup and says why, for example `Secrets missing in vault: [DB_PASSWORD]`.

**Tests:** copy [`code/springboot/application-test.yml`](../code/springboot/application-test.yml) to `src/test/resources/` and annotate tests with `@ActiveProfiles("test")`. It turns the vault off and sets the values directly.

## 5. Node.js

1. Copy [`code/node/vault.js`](../code/node/vault.js). It uses Node's built-in `fetch` (Node 18+), no packages.
2. Load the secrets **before** anything that reads them, such as `db.js`, which creates its pool when it is first required:

   ```js
   // app.js
   const { loadSecretsIntoEnv } = require('./vault');
   const { logger } = require('./monitoring');

   async function main() {
     const keys = await loadSecretsIntoEnv(['DB_USER', 'DB_PASSWORD']);
     logger.info({ keys }, 'secrets loaded from vault');    // key names only, never values

     const { pool } = require('./db');                       // reads process.env.DB_PASSWORD
     const express = require('express');
     // ... build the app as in docs/node.md
   }

   main().catch((err) => {
     logger.fatal({ err: err.message }, 'startup failed');
     process.exit(1);                                        // fail fast
   });
   ```

3. Run with `node --env-file=.env app.js` (Node 20.6+), or with the variables from Docker Compose.

**Tests / offline:** `VAULT_ENABLED=false` skips the vault; set `DB_USER` and `DB_PASSWORD` directly.

## 6. App in Docker

The app container reaches the vault on the host through `host.docker.internal`. Both compose files in `code/` already have this:

```yaml
services:
  orders-service:
    environment:
      VAULT_URL: http://host.docker.internal:8085
      VAULT_CLIENT_ID: ${VAULT_CLIENT_ID}          # from the git-ignored .env next to docker-compose.yml
      VAULT_CLIENT_SECRET: ${VAULT_CLIENT_SECRET}
    extra_hosts:
      - "host.docker.internal:host-gateway"
```

**Open the host firewall for it.** With ufw on (the default on Omarchy/Arch setups), containers can't reach ports on the host, and the app fails at startup with `Could not load secrets … HttpConnectTimeoutException`. Allow Docker's private address range to reach the vault's port only:

```bash
sudo ufw allow from 172.16.0.0/12 to any port 8085 proto tcp
```

`172.16.0.0/12` covers the subnets Docker gives its networks by default (`172.17.x` to `172.31.x`). Check it from a container:

```bash
docker run --rm --add-host host.docker.internal:host-gateway curlimages/curl \
  -s -o /dev/null -w '%{http_code}\n' http://host.docker.internal:8085/actuator/health    # 200
```

Apps running on the host itself don't need this rule.

## 7. How it fits with the other platforms

| Platform | What changes with the vault |
|---|---|
| **Monitoring** | Log only key **names** when secrets load, never values (both `code/` samples do). A failed vault read stops the app, so Prometheus shows the target **DOWN** and Loki has the reason (`startup failed` / `Could not load secrets`). Ship the vault's own logs too: give its container the `monitoring.logs=true` label, or point `logging.file.name` into `app-logs/vault-manager/` |
| **PGaas** | The app's DB password lives in the vault. PGaas's `pgaas_reader` password stays in `PGaas/pgaas-servers.yml`, which is git-ignored. Don't give PGaas the app's credentials |
| **RPaaS** | Changing a secret takes effect only when the app restarts, so a password or key rotation is a release: put it in the release notes and the RFC implementation plan, with the vault's **Audit log** (showing the new version was read) as evidence |

**Rotating a secret:** update it in the UI (its version goes up), restart the app, check the Audit log for `SECRETS_READ` by the app's client id.
**Rotating the credential:** generate a new one, deploy with it, then disable and revoke the old one once its **Last used** stops changing.

## 8. Before real use

The vault's defaults are dummies. Before any real secret goes in, work through its [production checklist](https://github.com/Himanshu-Koshti-lab/vault-manager#production-checklist): new master key, JWT secret and admin password, `VAULT_SEED_DEMO=false`, HTTPS only (`VAULT_URL` must be `https://`), and rate limiting in front of it.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Vault returned HTTP 401` | Wrong client id/secret, or the credential is disabled or revoked. Generate a new one if the secret is lost |
| `Secrets missing in vault: [X]` | Key not added in **this** environment's tab, or different case (keys are case-sensitive) |
| `Could not load secrets … Connection refused` | Vault not running, or wrong `VAULT_URL`. From Docker use `host.docker.internal:8085`, not `localhost` |
| Timeout from a container only (`HttpConnectTimeoutException`, `ETIMEDOUT`) | Host firewall: `sudo ufw allow from 172.16.0.0/12 to any port 8085 proto tcp` ([details](#6-app-in-docker)) |
| Spring: `Could not resolve placeholder 'DB_PASSWORD'` | Post-processor not registered (check `spring.factories` and the interface name for your Boot version), or `vault.enabled=false` without the value set |
| Spring: `ClassNotFoundException … env.EnvironmentPostProcessor` | Boot 4 project using the Boot 3 interface name, or the other way round |
| App connects to the DB with the wrong password | The vault's dev `DB_PASSWORD` must match what the dev Postgres was created with |
| Vault UI on 5175 can't log in | Start it with `VAULT_API_TARGET=http://localhost:8085` so `/api` reaches the backend |
