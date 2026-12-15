# Start the platforms

On a new machine, install the tools first: [Linux](setup/linux.md) · [macOS](setup/mac.md) · [Windows](setup/windows.md). Those guides also run everything in the kind cluster instead.

You need Docker with Compose (your user in the `docker` group), Java 25+ and Node 20+ (vault-manager itself needs Java 21+).

Clone the four platforms next to each other — every path in these docs assumes this layout:

```
~/Work/
├── PGaas/
├── RPaaS/
├── vault-manager/
├── monitoring-infrastructure/
└── <your-project>/
```

```bash
cd ~/Work
git clone https://github.com/Himanshu-Koshti-lab/PGaas.git
git clone https://github.com/Himanshu-Koshti-lab/RPaaS.git
git clone https://github.com/Himanshu-Koshti-lab/monitoring-infrastructure.git
git clone https://github.com/Himanshu-Koshti-lab/vault-manager.git
```

## Start them, in this order

| # | Platform | Guide | Why this order |
|---|---|---|---|
| 1 | monitoring-infrastructure | [monitoring/setup.md](monitoring/setup.md) | Creates the Docker network your app joins |
| 2 | RPaaS | [rpaas/setup.md](rpaas/setup.md) | Takes 8080 and 5173 first; the vault moves around it |
| 3 | PGaas | [pgaas/setup.md](pgaas/setup.md) | Reads its server list at startup |
| 4 | vault-manager | [vault/setup.md](vault/setup.md) | Must be up before your app starts: the app loads its secrets from it |

## Check everything is up

```bash
~/Work/monitoring-infrastructure/monitoring.sh status
curl -s http://localhost:4000/api/health/db          # RPaaS database
curl -s http://localhost:8090/actuator/health        # PGaas
curl -s http://localhost:8085/actuator/health        # vault-manager
```

## Stop

```bash
~/Work/monitoring-infrastructure/monitoring.sh stop
cd ~/Work/RPaaS && npm run down
cd ~/Work/PGaas && docker compose stop                   # and Ctrl+C the backend
cd ~/Work/vault-manager && docker compose stop           # and Ctrl+C the backend and UI
```

Data is kept in Docker volumes in every case.

Next: onboard your [Spring Boot](onboarding/springboot.md) or [Node.js](onboarding/node.md) project.
