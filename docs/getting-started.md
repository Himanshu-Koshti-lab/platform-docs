# Start the platforms

You need Docker with Compose (your user in the `docker` group), Java 25+ and Node 20+.

Clone the three platforms next to each other — every path in these docs assumes this layout:

```
~/Work/
├── PGaas/
├── RPaaS/
├── monitoring-infrastructure/
└── <your-project>/
```

```bash
cd ~/Work
git clone https://github.com/Himanshu-Koshti-lab/PGaas.git
git clone https://github.com/Himanshu-Koshti-lab/RPaaS.git
git clone https://github.com/Himanshu-Koshti-lab/monitoring-infrastructure.git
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

## Check everything is up

```bash
~/Work/monitoring-infrastructure/monitoring.sh status
curl -s http://localhost:4000/api/health/db          # RPaaS database
curl -s http://localhost:8090/actuator/health        # PGaas
```

## Stop

```bash
~/Work/monitoring-infrastructure/monitoring.sh stop
cd ~/Work/RPaaS && npm run down
cd ~/Work/PGaas && docker compose stop                   # and Ctrl+C the backend
```

Data is kept in Docker volumes in every case.

Next: onboard your [Spring Boot](springboot.md) or [Node.js](node.md) project.
