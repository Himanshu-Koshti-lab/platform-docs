// Postgres pool. application_name makes this app's sessions easy to find in PGaas (Info -> Sessions).
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://orders:orders-dev-password@localhost:5434/orders',
  application_name: process.env.APP_NAME || 'orders-service',
  max: Number(process.env.DB_POOL_MAX ?? 10),
  idleTimeoutMillis: 30_000,
});

module.exports = { pool };
