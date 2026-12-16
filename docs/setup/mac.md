# New machine setup: macOS

Everything you install by hand on a fresh Mac to run the platforms and any app in the local **kind** cluster, with
its database from **PGaaS** (Postgres as a Service). Works on Apple silicon (M1 and later) and Intel Macs.

Other systems: [Linux](linux.md) · [Windows](windows.md)

## What you need

| Tool | Why | Version |
|---|---|---|
| Homebrew | Installs everything else | current |
| Docker Desktop (or Colima) | Builds every image and runs the kind nodes | any current |
| kind | The local Kubernetes cluster `learn` (3 nodes, in Docker) | v0.33.0 or newer |
| kubectl | Talks to the cluster; Kustomize is built in | v1.37 or newer |
| git, GNU make, openssl | Clone the repos, run each repo's `make deploy`, create random secrets | any |
| Java 25+ and Node 20+ | **Only** to run an app on the host (`mvn spring-boot:run`, `node app.js`). Images build inside Docker | optional |

Hardware: at least **16 GB RAM and 30 GB free disk**. The cluster has 3 nodes, and each namespace has a quota
(infra: 8 Gi of memory limits, product: 4 Gi).

## 1. Install Homebrew, the base tools and Docker

```bash
xcode-select --install                       # Apple's command line tools: git, make, curl
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Follow the two `eval "$(/opt/homebrew/bin/brew shellenv)"` lines Homebrew prints at the end (Apple silicon), so
`brew` is on your `PATH`. Then:

```bash
brew install git make openssl
brew install --cask docker                   # Docker Desktop
```

Open **Docker Desktop** once from Applications and accept its terms. Then in **Settings → Resources** give it at
least **8 CPUs if you have them, 10 GB memory and 64 GB disk**: the kind nodes live inside Docker Desktop's VM, and
its default memory is too small for all the apps.

```bash
docker run --rm hello-world
```

Prefer no Docker Desktop? `brew install colima docker && colima start --cpu 6 --memory 10 --disk 64` works the same
for kind.

## 2. Install kubectl and kind

```bash
brew install kubectl kind
kubectl version --client
kind version
```

Optional, only to run apps on the host: `brew install openjdk node` (check `java -version` is 25+ and `node -v`
20+; follow brew's note to link the JDK), or use [SDKMAN](https://sdkman.io/) and [nvm](https://github.com/nvm-sh/nvm).

## 3. Clone the repos

Every path in these docs assumes this layout:

```bash
mkdir -p ~/Work && cd ~/Work
for r in k8s-learning PGaas vault-manager RPaaS monitoring-infrastructure TaskManager red-skull platform-docs; do
  git clone https://github.com/Himanshu-Koshti-lab/$r.git
done
```

## 4. Create the kind cluster

Use the config in `k8s-learning` (1 control plane + 2 workers, and host port 30080). Not Red Skull's
`deploy/kind-cluster.yaml`, which lacks the 30080 mapping.

```bash
kind create cluster --config ~/Work/k8s-learning/manifests/00-setup/kind-cluster.yaml --wait 180s
kubectl config use-context kind-learn
kubectl get nodes          # learn-control-plane, learn-worker, learn-worker2: all Ready
```

Every repo's Makefile expects the cluster name `learn`.

## 5. Start PGaaS first

Every app gets its database from PGaaS, so it goes in before anything else.

```bash
cd ~/Work/PGaas
make cnpg-operator     # once per cluster: the operator that runs Postgres (leader + standby)
make deploy            # build → load into kind → secrets → Postgres → PGaaS, in namespace infra-dev
make agent-image       # pgaas-agent image, which every app runs as a sidecar in its pod
make admin-password    # the password for login "admin"; keep it in a password manager
make port-forward      # leave running: http://localhost:8102
```

Sign in at http://localhost:8102 as `admin`. Dev quick login is on in kind, so the login page can also sign you in
with one tap.

## 6. Issue an app token per app

In PGaaS open **Registry**. Each app already listed in `registry/databases.json` has a row; click **issue token**
for it. The token is shown **once**: paste it straight into that app's `make pgaas-token` in the next step.

| App | Registry row |
|---|---|
| vault-manager | `vault-manager` / `dev` |
| RPaaS | `rpaas` / `dev` |
| TaskManager | `taskmanager` / `dev` |
| Red Skull | `red-skull` / `dev` |

The registry also lists `eds`, `ers` and `falcon` (product-dev) and `hawkeye` (infra-dev); they work the same way.

## 7. Run any app on its own

Each app is independent: it needs only the cluster and PGaaS. Deploy just the ones you want, in any order.

```bash
cd ~/Work/<app>
make pgaas-token       # once: paste the token from step 6 (not echoed)
make deploy            # build → load into kind → apply → wait for the database and the app
make port-forward      # leave running in its own terminal
```

| App | Folder | Namespace | URL after `make port-forward` |
|---|---|---|---|
| PGaaS | `PGaas` | `infra-dev` | http://localhost:8102 |
| RPaaS | `RPaaS` | `infra-dev` | http://localhost:8101 |
| vault-manager | `vault-manager` | `infra-dev` | http://localhost:8103 (`make admin-password` for the login) |
| TaskManager | `TaskManager` | `product-dev` | http://localhost:8104 |
| Red Skull | `red-skull` | `infra-dev` | http://localhost:8091 |
| Monitoring | `monitoring-infrastructure` | `infra-dev` | Grafana http://localhost:8105, Prometheus http://localhost:8106 |

Monitoring needs no token (`make deploy`, then `make port-forward`; `make grafana-password` for the login).

What the database step does: pgaas-agent beside the app asks PGaaS with the token, PGaaS creates
`<app>-dev-host-request-db`, and the agent writes the Secret `<app>-db`, which the app reads as environment variables.
Watch it with `kubectl -n <namespace> logs deploy/<app> -c pgaas-agent` or on the Registry screen (database
**Ready**, delivery **Delivered**).

## 8. Your own app

1. Pull request to PGaaS adding your line to `registry/databases.json`:
   `{"app": "<app>", "env": "dev", "url": "http://<app>-pgaas-agent.product-dev.svc.cluster.local:8080"}`.
2. After the merge, an admin issues the token (step 6). Store it in `product-dev` as `<app>-pgaas-token`.
3. Copy [`code/pgaas/pgaas-agent.yaml`](../../code/pgaas/pgaas-agent.yaml) into your `deploy/` and rename
   `orders-service` to your app: it adds the agent as a sidecar to your app's Deployment (merge the ▶ parts into yours).
4. Add `envFrom: [{secretRef: {name: <app>-db}}]` to your container, then build, `kind load docker-image`, and apply.

The full walkthrough: [PGaaS §4](../pgaas/README.md#4-get-a-database-from-the-registry-kubernetes), and
[Spring Boot](../onboarding/springboot.md) or [Node.js](../onboarding/node.md) onboarding.

## Check it works

```bash
kubectl get pods -A | grep -vE 'Running|Completed|NAME'     # empty = every pod is fine
for u in 8101/api/health 8102/actuator/health 8103/actuator/health 8104/actuator/health; do
  printf '%-25s %s\n' "$u" "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:$u)"
done
```

## After a restart

The cluster and its data survive. Start **Docker Desktop** (or `colima start`) first. If `kubectl` then says
`connection refused`, the node containers are stopped:

```bash
docker start learn-control-plane learn-worker learn-worker2
kubectl wait --for=condition=Ready nodes --all --timeout=180s
```

Port-forwards don't survive: run `make port-forward` again in each app you need. **Don't** run `kind create cluster`
again (it fails with "node(s) already exist"), and never `kind delete cluster` unless you mean to lose every app's data.

## macOS-only gotchas

| Problem | Fix |
|---|---|
| `make` complains, or a Makefile acts oddly | macOS ships make 3.81. Use GNU make from brew as `gmake`, or put it first: `export PATH="$(brew --prefix)/opt/make/libexec/gnubin:$PATH"` in `~/.zshrc` |
| `sed -i` fails with "invalid command code" (in the docs' one-liners) | BSD sed needs `sed -i ''`. Or `brew install gnu-sed` and use `gsed` |
| `base64: invalid option -- d` | Old macOS; use `base64 -D`, or `brew install coreutils` |
| Pods `Pending`, OOMKilled, or `make deploy` times out | Give Docker Desktop more memory (Settings → Resources) and restart it |
| Port 5000 or 7000 already in use | AirPlay Receiver: turn it off in System Settings → General → AirDrop & Handoff |
| App on the host not scraped by Prometheus | Target `host.docker.internal:<port>`; allow the incoming connection when macOS asks |
| Image built on Apple silicon fails on an Intel cluster or CI | Images are built for your CPU (arm64). Locally that's fine; for others build with `docker buildx build --platform linux/amd64` |
