# Start the platforms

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

## 1. Monitoring (start first — it creates the Docker network your app joins)

```bash
cd ~/Work/monitoring-infrastructure
./monitoring.sh start          # waits until every service is healthy
```

| | |
|---|---|
| Grafana | http://localhost:3000 (`admin` / `admin`, change via `.env`) |
| Prometheus targets | http://localhost:9090/targets |
| Alloy pipelines | http://localhost:12345 |

## 2. RPaaS

```bash
cd ~/Work/RPaaS
cp .env.example .env
npm install
npm run up                     # Postgres :5432 + local ServiceNow :8080
npm run dev                    # API :4000, web http://localhost:5173
```

Sign in with a development user, e.g. `abel.tuter@example.com` (no password).

## 3. PGaas

```bash
cd ~/Work/PGaas
docker compose up -d                                     # demo Postgres :5433
cd frontend && npm install && npm run build && cd ..     # UI into the backend
cd backend && ./mvnw spring-boot:run                     # http://localhost:8090
```

PGaas reads extra servers from `PGaas/pgaas-servers.yml` at startup. You will add your app's database there in [PGaas: watch your app's database](pgaas.md).

## 4. vault-manager (on 8085 / 5175, because RPaaS uses its default 8080 / 5173)

```bash
cd ~/Work/vault-manager
docker compose up -d                                              # Postgres :5434
cd backend && ./mvnw package -DskipTests
PORT=8085 java -jar target/vault-manager-*.jar                    # API :8085

# second terminal
cd ~/Work/vault-manager/frontend && npm install
VAULT_API_TARGET=http://localhost:8085 VITE_PUBLIC_VAULT_URL=http://localhost:8085 \
  npx vite --port 5175 --strictPort                               # UI http://localhost:5175
```

Admin login `admin` / `Admin@123` (dummy). Its `scripts/vault.sh` has 8080/5173 fixed, so use it only when RPaaS isn't running. If your app will run in Docker and the host has ufw, also run `sudo ufw allow from 172.16.0.0/12 to any port 8085 proto tcp` ([why](vault.md#6-app-in-docker)).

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

Next: onboard your [Spring Boot](springboot.md) or [Node.js](node.md) project.
