// Postgres pool. Require it only after the vault secrets are loaded (see vault.js / docs/vault/README.md).
// DB_USER and DB_PASSWORD come from the vault; host, port and database are plain config.
// application_name makes this app's sessions easy to find in PGaas (Info -> Sessions).
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5435),
  database: process.env.DB_NAME ?? 'orders',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  application_name: process.env.APP_NAME || 'orders-service',
  max: Number(process.env.DB_POOL_MAX ?? 10),
  idleTimeoutMillis: 30_000,
});

module.exports = { pool };
