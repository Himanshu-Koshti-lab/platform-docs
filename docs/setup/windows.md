# New machine setup: Windows

Everything you install by hand on a fresh Windows 10 (22H2) or Windows 11 PC to run the platforms and any app in the
local **kind** cluster, with its database from **PGaaS** (Postgres as a Service).

**You work inside WSL 2 (Ubuntu), not in PowerShell.** Every repo's `make deploy` is a bash Makefile (`bash`, `stty`,
`base64`, `openssl`), so it doesn't run in PowerShell or cmd. Once WSL is set up, steps 3–8 are the same as on Linux.

Other systems: [Linux](linux.md) · [macOS](mac.md)

## What you need

| Tool | Where | Why |
|---|---|---|
| WSL 2 + Ubuntu 24.04 | Windows | The Linux shell everything runs in |
| Docker Desktop (WSL 2 backend) | Windows | Builds every image and runs the kind nodes |
| kind v0.33.0, kubectl v1.37.3 | Inside Ubuntu | The cluster `learn` and the client |
| git, make, curl, openssl | Inside Ubuntu | Clone the repos, run `make deploy`, create random secrets |
| Java 25+ and Node 20+ | Inside Ubuntu, optional | **Only** to run an app on the host. Images build inside Docker |

Hardware: virtualization turned on in the BIOS/UEFI, at least **16 GB RAM and 40 GB free disk**. The cluster has 3
nodes, and each namespace has a quota (infra: 8 Gi of memory limits, product: 4 Gi).

## 1. Install WSL 2, Ubuntu and Docker Desktop

In **PowerShell as Administrator**:

```powershell
wsl --install -d Ubuntu-24.04
```

Restart when asked. Ubuntu opens and asks for a Linux user name and password. Check it is WSL **2**:

```powershell
wsl -l -v           # VERSION must be 2; if not: wsl --set-version Ubuntu-24.04 2
```

Give WSL enough memory: create `%UserProfile%\.wslconfig` (for example in Notepad) with

```ini
[wsl2]
memory=10GB
processors=6
```

then run `wsl --shutdown` in PowerShell so it takes effect.

Install **[Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/)**, or in PowerShell
`winget install -e --id Docker.DockerDesktop`. In its **Settings**:

* **General**: *Use the WSL 2 based engine* on.
* **Resources → WSL integration**: turn on **Ubuntu-24.04**.

Everything from here is typed in the **Ubuntu** terminal (Start menu → Ubuntu, or Windows Terminal).

```bash
sudo apt update
sudo apt install -y ca-certificates curl git make openssl
docker run --rm hello-world          # works through Docker Desktop
```

Stop Git from changing line endings, or the bash scripts break with `$'\r': command not found`:

```bash
git config --global core.autocrlf input
```

## 2. Install kubectl and kind (inside Ubuntu)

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

Docker Desktop also puts a Windows `kubectl.exe` on your PATH. Inside Ubuntu, `which kubectl` must print
`/usr/local/bin/kubectl`.

Optional, only to run apps on the host: Java 25+ (for example [SDKMAN](https://sdkman.io/)) and Node 20+ (for
example [nvm](https://github.com/nvm-sh/nvm)), both inside Ubuntu.

**Keep the repos in the Linux file system** (`~/Work`, which is `\\wsl$\Ubuntu-24.04\home\<you>\Work` from Windows),
never under `/mnt/c/...`: builds there are many times slower and file permissions break. VS Code opens them with the
*WSL* extension (`code .` from Ubuntu).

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

URLs such as http://localhost:8102 open in your normal **Windows** browser: WSL 2 forwards `localhost` to Windows.

## After a restart

The cluster and its data survive. Start **Docker Desktop** first (or set it to start on sign-in), then open Ubuntu.
If `kubectl` says `connection refused`, the node containers are stopped:

```bash
docker start learn-control-plane learn-worker learn-worker2
kubectl wait --for=condition=Ready nodes --all --timeout=180s
```

Port-forwards don't survive: run `make port-forward` again in each app you need. **Don't** run `kind create cluster`
again (it fails with "node(s) already exist"), and never `kind delete cluster` unless you mean to lose every app's data.

## Windows-only gotchas

| Problem | Fix |
|---|---|
| `make: command not found` or `'make' is not recognized` | You are in PowerShell. Open the Ubuntu terminal |
| `$'\r': command not found`, `bad interpreter: /bin/bash^M` | Windows line endings. `git config --global core.autocrlf input`, then re-clone (or `git checkout -- .` after `git add --renormalize .`) |
| `Cannot connect to the Docker daemon` in Ubuntu | Docker Desktop isn't running, or WSL integration for Ubuntu-24.04 is off |
| Builds very slow, `permission denied` on scripts | Repos are under `/mnt/c`. Move them to `~/Work` |
| `kubectl` talks to the wrong cluster | Windows `kubectl.exe` was picked up: `which kubectl`, then `kubectl config use-context kind-learn` |
| Pods `Pending`, OOMKilled, or `make deploy` times out | Raise `memory=` in `.wslconfig`, `wsl --shutdown`, start again |
| `localhost:<port>` doesn't open in the Windows browser | Make sure `make port-forward` still runs in Ubuntu, then try `http://127.0.0.1:<port>` |
| Corporate VPN breaks image pulls or DNS in WSL | Set `networkingMode=mirrored` and `dnsTunneling=true` under `[wsl2]` in `.wslconfig` (Windows 11), then `wsl --shutdown` |
| Hyper-V / virtualization error when installing WSL | Turn on virtualization in BIOS/UEFI, and *Virtual Machine Platform* in Windows Features |
