# Start PGaas

```bash
cd ~/Work/PGaas
docker compose up -d                                     # demo Postgres :5433
cd frontend && npm install && npm run build && cd ..     # UI into the backend
cd backend && ./mvnw spring-boot:run                     # http://localhost:8090
```

PGaas reads extra servers from `PGaas/pgaas-servers.yml` at startup. You will add your app's database there in [PGaas: watch your app's database](README.md).

Stop with `Ctrl+C` for the backend and `docker compose stop` for the demo Postgres. Next: [add your app's database](README.md).
