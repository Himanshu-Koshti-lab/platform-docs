# Start RPaaS

```bash
cd ~/Work/RPaaS
cp .env.example .env
npm install
npm run up                     # Postgres :5432 + local ServiceNow :8080
npm run dev                    # API :4000, web http://localhost:5173
```

Sign in with a development user, e.g. `abel.tuter@example.com` (no password).

Stop with `npm run down` (Postgres and ServiceNow mock; data is kept) and `Ctrl+C` for `npm run dev`. Next: [register your app](README.md).
