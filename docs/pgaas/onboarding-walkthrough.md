# Onboarding an app to PGaas: the 7 steps

How an app running in kind gets its PostgreSQL database from PGaas, step by step. The worked example is **Heimdall** (an identity provider in `infra-dev`), onboarded on 2026-12-16. For another app, replace `heimdall` with your app's name and `infra-dev` with its namespace (`product-dev` for product apps, see [namespaces](../architecture.md#namespaces-in-kind)).

The short version of the same flow is in the [PGaas guide §4](README.md#4-get-a-database-from-the-registry-kubernetes). This page adds the sidecar layout, the token in detail, and the problems you may hit.

```mermaid
sequenceDiagram
  participant Dev as You
  participant GH as PGaas repo (GitHub)
  participant P as PGaas (infra-dev)
  participant A as pgaas-agent (sidecar)
  participant App as your app
  Dev->>GH: 1. PR: registry entry
  P->>GH: 3. reads registry (every 2 min / sync)
  Dev->>P: 4. admin issues app token
  Dev->>Dev: 4. token → Secret <app>-pgaas-token
  Dev->>App: 5. make deploy
  A->>P: 6. POST /api/v1/databases/<app>/<env> (token)
  P->>A: 6. signed credentials → registry url
  A->>App: 6. writes Secret <app>-db, app starts
  Dev->>App: 7. check
```

| # | Step | Who | Where it changes |
|---|---|---|---|
| 1 | Registry entry | you (PR), PGaas maintainer (merge) | PGaas repo |
| 2 | Manifests: agent sidecar + Secret | you | your app's repo |
| 3 | PGaas reads the registry | automatic, or an admin syncs | PGaas |
| 4 | **App token** | PGaas admin issues, you store | PGaas + your namespace |
| 5 | Deploy | you | kind |
| 6 | Database delivery | automatic | PGaas → agent → Secret |
| 7 | Check | you | kind, PGaas UI |

## 1. Registry entry (PR to PGaas)

Add one line to `registry/databases.json` in the [PGaas repo](https://github.com/Himanshu-Koshti-lab/PGaas/blob/main/registry/databases.json) ([example](../../code/pgaas/registry-entry.json)). Heimdall's entry was PGaas PR #58:

```json
{"app": "heimdall", "env": "dev", "url": "http://heimdall-pgaas-agent.infra-dev.svc.cluster.local:8080"}
```

- This is the **access list**: only listed apps may ask for a database, and PGaas sends the credentials **only** to this `url`, never to an address in the request.
- `url` is the Service of your pgaas-agent (step 2), port 8080.
- Your database will be `<app>-<env>-host-request-db` (here `heimdall-dev-host-request-db`).

## 2. Manifests in your app's repo

The agent runs as a **native sidecar** in your app's pod (an init container with `restartPolicy: Always`). EDS, ERS, Falcon and Heimdall use this layout; copy it from one of them, e.g. Heimdall's [`deploy/base/`](https://github.com/Himanshu-Koshti-lab/heimdall/tree/main/deploy/base).

| Object | Purpose |
|---|---|
| ServiceAccount `heimdall-pgaas-agent` | the pod's identity. `automountServiceAccountToken: false`: only the agent container mounts a token (projected volume), the app has none |
| Role + RoleBinding `heimdall-pgaas-agent` | may create Secrets, and read/change only `heimdall-db` |
| Service `heimdall-pgaas-agent` :8080 → sidecar port `agent` (9080) | the registry `url`. Needs **`publishNotReadyAddresses: true`**: the app is not Ready until it has its database, so without it the first delivery could never arrive |
| Sidecar `pgaas-agent` | env `PGAAS_APP=heimdall`, `PGAAS_ENV=dev`, `PGAAS_URL=http://pgaas.infra-dev.svc.cluster.local:8090`, `SECRET_NAME=heimdall-db`, `PORT=9080`, `PGAAS_TOKEN` from Secret `heimdall-pgaas-token` |
| App container | `envFrom: [{secretRef: {name: heimdall-db}}]`, so Spring Boot gets `SPRING_DATASOURCE_*` with no code change |
| Pod | `enableServiceLinks: false`, so Services don't inject variables like `HEIMDALL_PORT=tcp://…` that clash with the app's own settings |

The agent image `pgaas-agent:0.11.0` is built and loaded into kind once with `make agent-image` in the PGaas repo.

## 3. PGaas reads the registry

PGaas reads `main` every 2 minutes. To do it at once, a PGaas admin clicks **Sync now** on the Registry part of **Managed databases**, or calls `POST /api/registry/sync`.

Two things that delayed Heimdall:
- `raw.githubusercontent.com` can show the old file for a few minutes after a merge. Sync again after that.
- The sync from inside kind failed once with `HTTP connect timed out`. `GET /api/registry` shows the `error`; just retry.

Done when the entry (`heimdall/dev`) is in the list.

## 4. The app token

The token is **your app's password to PGaas**. The agent sends it with every request (`Authorization: Bearer …`). Without it the agent cannot ask for the database, and the pod never starts. A PGaas admin issues it. **It is shown only once** (PGaas keeps a hash), and issuing it again replaces it, so the old one stops working.

### a) By hand (the usual way)

1. In PGaas, go to **Managed databases → `heimdall/dev` → Issue token** and copy the token.
2. In your app's repo, store it as a Secret without echoing it:

   ```bash
   make pgaas-token        # asks for the token, input hidden
   ```

   which does:

   ```bash
   read -rsp 'PGaas app token: ' t; echo
   kubectl -n infra-dev create secret generic heimdall-pgaas-token --from-literal=PGAAS_TOKEN="$t" \
     --dry-run=client -o yaml | kubectl apply -f -
   unset t
   ```

### b) By script (how it was done for Heimdall)

The same API the UI calls. The token goes from the response straight into the Secret and is never printed:

```bash
kubectl -n infra-dev port-forward svc/pgaas 8102:8090 &
export PGAAS=http://localhost:8102 PGAAS_USER=admin    # a PGaas admin; asks for the password
./code/pgaas/pgaas-login.sh /tmp/pgaas.jar              # encrypted sign-in, session in the cookie jar

xsrf=$(awk '$6 == "XSRF-TOKEN" {print $7}' /tmp/pgaas.jar)
TOKEN=$(curl -sf -b /tmp/pgaas.jar -c /tmp/pgaas.jar -X POST -H "X-XSRF-TOKEN: $xsrf" \
  "$PGAAS/api/registry/heimdall/dev/token" | jq -j .token)     # -j: no trailing newline
kubectl -n infra-dev create secret generic heimdall-pgaas-token --from-literal=PGAAS_TOKEN="$TOKEN" \
  --dry-run=client -o yaml | kubectl apply -f -
unset TOKEN; rm -f /tmp/pgaas.jar

# check: length only, never the value (Heimdall's: 49)
kubectl -n infra-dev get secret heimdall-pgaas-token -o jsonpath='{.data.PGAAS_TOKEN}' | base64 -d | wc -c
```

Pitfalls:
- **Use `jq -j`, not `jq -r`**: `-r` adds a newline, which becomes part of the token, and PGaas rejects it.
- Read `XSRF-TOKEN` again after any call that rewrites the cookie jar.
- The Secret lives in **your app's** namespace, next to the pod that uses it.

## 5. Deploy

```bash
make deploy     # docker build → kind load → kubectl apply -k deploy/overlays/dev → rollout status
```

`make deploy` stops early with a hint if the token Secret from step 4 is missing.

## 6. Database delivery (automatic)

The agent log (`kubectl -n infra-dev logs deploy/heimdall -c pgaas-agent`) shows each part:

```
pgaas-agent for heimdall/dev on :9080, secret heimdall-db
PGaas accepted: heimdall-dev-host-request-db is Provisioning, credentials go to http://heimdall-pgaas-agent.infra-dev.svc.cluster.local:8080/pgaas/credentials
wrote secret heimdall-db for database heimdall-dev-host-request-db
```

1. The agent asks with the token: `POST /api/v1/databases/heimdall/dev`, and PGaas answers `202`.
2. PGaas creates the database and its owner login, then POSTs the **signed** credentials to the registry `url`.
3. The agent checks the signature and writes the Secret `heimdall-db` (`SPRING_DATASOURCE_*`, `DATABASE_URL`, `PG*`).
4. Kubernetes retries the app container until the Secret exists. The app then starts and runs its own migrations (Flyway for Heimdall).

## 7. Check

```bash
make status                                   # pod 2/2 Running, "database: heimdall-dev-host-request-db"
kubectl -n infra-dev logs deploy/heimdall -c heimdall | grep -i flyway    # migrations applied
```

In PGaas, the database shows **Ready** and the delivery **Delivered**. Then use the app itself (Heimdall: `make port-forward`, http://localhost:8196, a full sign-in).

## When something is stuck

| Symptom | Cause | Fix |
|---|---|---|
| Pod `Init:CreateContainerConfigError`: secret "heimdall-pgaas-token" not found | step 4 not done | `make pgaas-token` |
| Agent log: `PGaas unreachable: …` | PGaas down, or wrong `PGAAS_URL` | `kubectl -n infra-dev get pods -l app.kubernetes.io/name=pgaas`, check the URL in the overlay |
| Agent log: `PGaas answered 401: …; trying again in 60s` (or 403) | wrong token (trailing newline, or issued again since), **or** the entry is not in PGaas's registry yet | step 3: sync and check `GET /api/registry`; if it is listed, issue a new token (step 4) and restart the pod |
| Agent log: `refused a delivery: bad signature or stale timestamp` | the delivery was not signed for this token (token issued again after the request) | `make pgaas-token` with the current token, restart the pod |
| `PGaas accepted …` but no `wrote secret` | PGaas cannot reach the `url` | Service name/namespace in the entry, `publishNotReadyAddresses: true`, NetworkPolicy (same `env` label) |
| App starts with errors like `HEIMDALL_PORT=tcp://…` | Service link variables | `enableServiceLinks: false` |

More in [troubleshooting](troubleshooting.md).

## Running the app on your laptop against the same database

Heimdall's and EDS's `make backend` source `scripts/pgaas-db.sh`. It reads the Secret `<app>-db`, port-forwards PGaas's PostgreSQL to `localhost:15432` and exports `SPRING_DATASOURCE_*`, so the local run shares data with the in-cluster app.
