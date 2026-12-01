// Metrics (Prometheus) and logs (Loki) for an Express app.
// Usage: app.use(monitor); app.get('/metrics', metricsHandler);
const client = require('prom-client');
const pino = require('pino');
const { version } = require('./package.json');

const APP_NAME = process.env.APP_NAME || 'orders-service';   // Same name everywhere

// --- Metrics ---
const register = new client.Registry();
register.setDefaultLabels({ app: APP_NAME, version });       // version matches the RPaaS release
client.collectDefaultMetrics({ register });                  // CPU, heap, event loop, GC

const httpRequests = new client.Counter({
  name: 'http_requests_total',
  help: 'Number of HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

const httpDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

// --- Logs (JSON lines) ---
// In Docker: leave LOG_FILE unset; logs go to stdout and Alloy collects them.
// On the host: LOG_FILE=~/Work/monitoring-infrastructure/app-logs/<app>/app.log
const logger = process.env.LOG_FILE
  ? pino({ base: { app: APP_NAME } }, pino.destination({ dest: process.env.LOG_FILE, mkdir: true }))
  : pino({ base: { app: APP_NAME } });

// Express middleware: counts and times each request by route pattern; logs 5xx.
function monitor(req, res, next) {
  if (req.path === '/metrics') return next();
  const end = httpDuration.startTimer();
  res.on('finish', () => {
    const route = req.route ? req.baseUrl + req.route.path : 'unmatched';   // never the raw URL
    const labels = { method: req.method, route, status: res.statusCode };
    httpRequests.inc(labels);
    end(labels);
    if (res.statusCode >= 500) logger.error({ ...labels, url: req.originalUrl }, 'request failed');
  });
  next();
}

async function metricsHandler(req, res) {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
}

module.exports = { register, logger, monitor, metricsHandler };
