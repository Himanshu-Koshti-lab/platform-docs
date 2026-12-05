# vault-manager: onboarding a team

How a team gets a service onto the vault: who does what, how to ask for access, how the credential is
handed over, and what to check before go-live. The code is in [vault/README.md](README.md). This page
covers the **process** around it.

This is the platform-docs version of the vault's own
[onboarding guide](https://github.com/Himanshu-Koshti-lab/vault-manager/blob/main/docs/onboarding.md),
with the ports and naming used here (API **8085**, UI **5175**, one app name everywhere).

> Every URL, client id and client secret below is a **dummy value**.

---

## 1. Roles

| Role | Who | Does |
|---|---|---|
| **Vault admin** | Platform team (holds the admin UI login) | Creates applications, enters secret values, generates and revokes credentials, reads the audit log |
| **Service team** | The team that owns the app | Lists the secrets it needs, keeps the client credential in its `.env` / secret store, adds the vault loader |

There is a single admin account. Service teams **don't** log in to the admin UI: they get one client
credential per environment, and it can only **read** their own app's secrets.

## 2. Before you ask

* **The app name.** Lowercase kebab-case, and the same name you use in Prometheus, PGaas and RPaaS
  (see [Conventions](../../README.md#conventions)), for example `orders-service`.
* **The environments** it runs in: `dev`, `qa`, `prod`.
* **The secret keys.** Passwords, API keys, tokens only. Hosts, ports and URLs such as `DB_URL` stay in
  normal config ([why](README.md#1-put-your-apps-secrets-in-the-vault)). Keys are **case-sensitive** and
  must match your config exactly (`${DB_PASSWORD}` needs `DB_PASSWORD`).
* **Where the client secret will live**: a git-ignored `.env`, CI/CD variables or a Kubernetes Secret.

## 3. Request access

Send the vault admin a request like this, or add it to the onboarding ticket from the
[checklist](../onboarding/checklist.md):

```text
Application:   orders-service
Owner team:    Orders (contact: <name / channel>)
Environments:  dev, qa, prod
Secret keys:   DB_USER, DB_PASSWORD, PAYMENT_API_KEY
Runs:          Docker (host.docker.internal) / host / Kubernetes namespace <ns>
Value source:  dev/qa values from <person>; prod values from <person> at go-live
```

**Never put secret values in the request**, a ticket or chat. Values go to the admin over an agreed
private channel, or the owner of a value types it into the UI with the admin.

## 4. Admin: create the app, secrets and credentials

In the admin UI (http://localhost:5175 locally):

1. **Applications → New**: the app name, with the owner team in the description.
2. On the **DEV** tab, add each secret. Values are write-only: nobody can read them back from the UI.
   Keep the original with its owner (database team, vendor portal) in case it's needed again.
3. **Client credentials → Generate credential**, with a label such as `orders docker`. Copy the client id
   (`orders-service-dev-3f9a…`) and the client secret: the secret is shown **once**.
4. Hand both over **privately** (password manager share, or straight into the team's secret store).
   Not email, chat or the ticket.
5. Repeat for **QA** and **PROD**, each with its own values and its own credential.

Then tell the team the client id, the keys created, and which `VAULT_URL` to use:

| Where the app runs | `VAULT_URL` |
|---|---|
| On the host | `http://localhost:8085` |
| In Docker on the same host | `http://host.docker.internal:8085` (and [open ufw for it](README.md#5-app-in-docker)) |
| In the kind cluster from vault-manager's `deploy/` | `http://vault-manager.vault-manager.svc:8080` |
| Anywhere real | The vault's `https://` URL |

## 5. Team: wire it in

1. Put `VAULT_URL`, `VAULT_CLIENT_ID` and `VAULT_CLIENT_SECRET` in the git-ignored `.env`
   ([vault/README.md §2](README.md#2-give-the-app-its-three-values)), or your deploy platform's secret store.
2. Add the loader: [Spring Boot](README.md#3-spring-boot) or [Node.js](README.md#4-nodejs).
3. Keep to the rules the loaders already follow: one request at startup, only the keys you need,
   **fail fast** on any error or a non-empty `missing`, and log key **names** only, never values.

## 6. Verify in dev, then promote

1. Check the credential without printing any values:

   ```bash
   set -a; . ./.env; set +a
   curl -s "$VAULT_URL/api/v1/secrets?keys=DB_USER,DB_PASSWORD" \
     -H "X-Vault-Client-Id: $VAULT_CLIENT_ID" \
     -H "X-Vault-Client-Secret: $VAULT_CLIENT_SECRET" | jq '{application, environment, missing}'
   ```

   Expect your app name, `"environment": "dev"` and `"missing": []`.
2. Start the app. The startup log lists the loaded key names; Prometheus shows the target **UP**.
3. The admin checks the vault's **Audit log** for `SECRETS_READ` by your client id, and no
   `CLIENT_AUTH_FAILED`.
4. Repeat for **qa** and **prod** with their own credentials. The build stays the same; only the
   credential changes.

## 7. Go-live checklist

- [ ] Every key the app needs is set in **prod**, with prod-only values.
- [ ] The **prod** credential belongs to this app only and is in the prod secret store, not in git or the image.
- [ ] `VAULT_URL` is `https://` (or the in-cluster Service), with certificate checks on.
- [ ] The app stops at startup if the vault is down, a key is missing or it gets a 401.
- [ ] No secret values in logs (check Loki), git, images or tickets.
- [ ] Audit log shows `SECRETS_READ` for the prod client id.
- [ ] The vault's [production checklist](https://github.com/Himanshu-Koshti-lab/vault-manager#production-checklist) is done.

## 8. Day 2

| Task | Steps |
|---|---|
| **Change a value** | Owner sends it privately → admin **Updates** it (version goes up) → team restarts the app → Audit log shows a new `SECRETS_READ`. In prod this is a release: track it in RPaaS ([§6 of the guide](README.md#6-how-it-fits-with-the-other-platforms)) |
| **Add a key** | Admin adds it in **every** environment **before** the code that needs it is deployed; otherwise the app stops with the key in `missing` |
| **Rotate a credential** | Admin generates a new one → team deploys with it → once the old one's **Last used** stops changing, admin **Disables**, then **Revokes** it |
| **Credential leaked** | Admin revokes it at once and issues a new one. Running instances keep their values, new ones can't start until they get the new credential. Rotate every secret value it could read |

## 9. Offboarding

1. Team removes the app and its `VAULT_*` settings from every environment.
2. Admin **Revokes** each credential and checks the Audit log shows no more reads.
3. Admin **Deletes** the application: this also deletes its secrets and credentials and **can't be undone**.
4. Owners of the underlying resources rotate or remove those values.
5. Remove the app from the other platforms too: its Prometheus scrape job and its PGaas entry; tell the RPaaS owners the app is retired.

## 10. FAQ

**Can my team see our secrets?** No. Values are write-only in the UI; only a client credential can read
them, and that is for the app, not for people.

**We lost the client secret.** It can't be recovered. Ask for a new credential; the old one gets revoked.

**Can one credential read dev and prod?** No. Each credential is bound to one app and one environment.

**Does the app need the vault while running?** Only at startup. If the vault is down, running instances
carry on, but new ones can't start.

**Errors?** See [vault/troubleshooting.md](troubleshooting.md).
