# New machine setup: Linux

Everything you install by hand on a fresh Linux machine to run the platforms and any app in the local **kind**
cluster, with its database from **PGaaS** (Postgres as a Service). Tested commands are for Ubuntu, Debian and Arch
Linux on x86-64 or ARM64.

Other systems: [macOS](mac.md) · [Windows](windows.md)

## What you need

| Tool | Why | Version |
|---|---|---|
| Docker Engine | Builds every image and runs the kind nodes | any current |
| kind | The local Kubernetes cluster `learn` (3 nodes, in Docker) | v0.33.0 |
| kubectl | Talks to the cluster; Kustomize is built in | v1.37.3 |
| git, make, curl, openssl | Clone the repos, run each repo's `make deploy`, create random secrets | any |
| Java 25+ and Node 20+ | **Only** to run an app on the host (`mvn spring-boot:run`, `node app.js`). Images build inside Docker | optional |

Hardware: at least **4 CPU cores, 16 GB RAM and 30 GB free disk**. The cluster has 3 nodes, and each namespace has a
quota (infra: 8 Gi of memory limits, product: 4 Gi).

## 1. Install the base tools and Docker

Ubuntu or Debian:

```bash
sudo apt update
sudo apt install -y ca-certificates curl git make openssl docker.io
```

Arch Linux:

```bash
sudo pacman -Syu --needed ca-certificates curl git make openssl docker
```

Start Docker and let your user use it, then **log out and back in**. Membership in the `docker` group is the same as
root access. ([Docker post-install](https://docs.docker.com/engine/install/linux-postinstall/))

```bash
sudo systemctl enable --now docker.service
sudo usermod -aG docker "$USER"
```

After signing back in:

```bash
docker run --rm hello-world
```

## 2. Install kubectl and kind

The script picks the binary for your CPU and checks the kubectl download before installing it.

```bash
(
  set -e
  case "$(uname -m)" in
    x86_64) arch=amd64 ;;
    aarch64) arch=arm64 ;;
    *) echo "Unsupported CPU architecture" >&2; exit 1 ;;
  esac
  d=$(mktemp -d); trap 'rm -rf "$d"' EXIT; cd "$d"
  url="https://dl.k8s.io/release/v1.37.3/bin/linux/${arch}/kubectl"
  curl -fsSLo kubectl "$url"
  curl -fsSLo kubectl.sha256 "$url.sha256"
  printf '%s  kubectl\n' "$(cat kubectl.sha256)" | sha256sum --check
  curl -fsSLo kind "https://kind.sigs.k8s.io/dl/v0.33.0/kind-linux-${arch}"
  sudo install -m 0755 kubectl kind /usr/local/bin/
)
kubectl version --client
kind version
```

Optional, only to run apps on the host: Java 25+ (for example `sudo apt install -y openjdk-25-jdk` where your release
has it, or [SDKMAN](https://sdkman.io/)) and Node 20+ (for example with [nvm](https://github.com/nvm-sh/nvm)).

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

## After a reboot

The cluster and its data survive. If `kubectl` says `connection refused`, the node containers are stopped:

```bash
sudo systemctl start docker.service        # skip if Docker starts on boot
docker start learn-control-plane learn-worker learn-worker2
kubectl wait --for=condition=Ready nodes --all --timeout=180s
```

Port-forwards don't survive: run `make port-forward` again in each app you need. **Don't** run `kind create cluster`
again (it fails with "node(s) already exist"), and never `kind delete cluster` unless you mean to lose every app's data.

## Linux-only gotchas

| Problem | Fix |
|---|---|
| `permission denied ... docker.sock` | You didn't log out and back in after `usermod -aG docker` |
| Pods stuck `Pending`, or `too many open files` in kind | Raise inotify limits: `sudo sysctl fs.inotify.max_user_watches=524288 fs.inotify.max_user_instances=512` (put them in `/etc/sysctl.d/` to keep them) |
| Port already in use | Check the [port map](../architecture.md#port-map-local); `sudo ss -lntp` shows who holds it |
| Firewall (ufw/firewalld) blocks a host-run app from Prometheus | Allow the monitoring subnet, see [architecture](../architecture.md#where-the-app-runs-two-modes) |
