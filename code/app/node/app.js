// Example Express entry point wired to all four platforms.
// Needs: npm install express prom-client pino pg
// Order matters: secrets from the vault first, then db.js (which reads DB_USER / DB_PASSWORD).
const express = require('express');
const { logger, monitor, metricsHandler } = require('./monitoring');
const { loadSecretsIntoEnv } = require('./vault');

async function main() {
  // Secrets first: db.js reads DB_USER / DB_PASSWORD when it is required (see step 3)
  const keys = await loadSecretsIntoEnv(['DB_USER', 'DB_PASSWORD']);
  logger.info({ keys }, 'secrets loaded from vault');      // names only, never values
  const { pool } = require('./db');

  const app = express();
  app.use(monitor);
  app.get('/metrics', metricsHandler);
  app.get('/health', async (req, res) => {
    await pool.query('select 1');
    res.json({ status: 'UP' });
  });

  app.get('/orders/:id', async (req, res) => {
    const { rows } = await pool.query('select * from orders where id = $1', [req.params.id]);
    logger.info({ orderId: req.params.id }, 'order fetched');
    res.json(rows[0] ?? null);
  });

  const PORT = process.env.PORT || 3001;
  app.listen(PORT, '0.0.0.0', () => logger.info({ port: PORT }, 'server started'));
}

main().catch((err) => {
  logger.fatal({ err: err.message }, 'startup failed');   // shows up in Loki
  process.exit(1);
});
