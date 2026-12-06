export const recipes = {
  stack: {
    label: "Application stack",
    choices: {
      "Spring Boot": {
        title: "Initialize Vault before Spring creates the datasource",
        text: "Add Actuator, Micrometer’s Prometheus registry and the PostgreSQL driver to pom.xml. Place the Vault post-processor in your Java package and register that class name in META-INF/spring.factories. Set the application name, datasource, port 8081 and exposed actuator endpoints in application.yml. For isolated tests, activate the test profile to disable Vault.",
        command:
          "./mvnw clean package -DskipTests\ndocker compose up -d --build\ncurl localhost:8081/actuator/health\ncurl localhost:8081/actuator/prometheus",
        note: "The package command above builds the local container example. The release guide uses ./mvnw verify for build and test evidence.",
        files: [
          "code/app/springboot/application.yml",
          "code/app/springboot/pom-dependencies.xml",
          "code/monitoring/springboot/pom-dependencies.xml",
          "code/vault/springboot/spring.factories",
          "code/vault/springboot/application-test.yml",
          "code/app/springboot/docker-compose.yml",
        ],
        sources: ["onboarding/springboot.md", "vault/README.md"],
      },
      "Node.js": {
        title: "Load the environment before creating the pg pool",
        text: "Keep app.js, db.js, vault.js and monitoring.js together. The loader runs first, then db.js reads the database settings. Mount the monitoring middleware before the routes. Listen on 0.0.0.0:3001 so Prometheus can reach the app, and log JSON with pino.",
        command:
          "npm install express prom-client pino pg\ndocker compose up -d --build\ncurl localhost:3001/health\ncurl localhost:3001/metrics",
        note: "The checked-in db.js reads DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD. For kind, the guide shows how to use DATABASE_URL or let pg read PG* variables. Likewise, adjust the startup loader’s key list for secrets still coming from Vault.",
        files: [
          "code/app/node/app.js",
          "code/app/node/db.js",
          "code/vault/node/vault.js",
          "code/monitoring/node/monitoring.js",
          "code/app/node/docker-compose.yml",
        ],
        sources: ["onboarding/node.md", "pgaas/README.md"],
      },
    },
  },
  database: {
    label: "Database source",
    choices: {
      "Registry in kind": {
        title: "Deliver the database login into the namespace",
        text: "Add the app, environment and agent Service URL to PGaas/registry/databases.json by PR. After merge an admin issues the token. Store it in <app>-pgaas-token, deploy the agent and reference <app>-db in the app pod. The callback URL limits where credentials can be delivered.",
        command: "envFrom:\n  - secretRef:\n      name: orders-service-db",
        note: "The registry accepts dev, qa, stage and prod. The release walkthrough documents DEV, QA and PROD. No separate staging release gate is defined.",
        files: [
          "code/pgaas/registry-entry.json",
          "code/pgaas/pgaas-agent.yaml",
        ],
        sources: ["pgaas/README.md", "pgaas/troubleshooting.md"],
      },
      "Own PostgreSQL": {
        title: "Give PGaas a read-only view",
        text: "Run the read-only role SQL as the database owner. CONNECT, schema and table permissions expose the app’s tables. pg_monitor makes other sessions visible. Register the server under the same app ID and restart PGaas. For host-run PGaas, use the published database port, for example localhost:5435.",
        note: "The app’s database login comes from Vault. PGaas uses a different read-only login. Its local server configuration contains credentials and is Git-ignored.",
        files: [
          "code/pgaas/db-readonly-role.sql",
          "code/pgaas/pgaas-servers.yml",
        ],
        sources: ["pgaas/README.md"],
      },
      "Admin-created": {
        title: "Ask a PGaas admin for a managed database",
        text: "With provisioning enabled, the admin opens Managed databases, enters the app and environment, and receives the endpoint, login and password. The generated database and owner follow <app>-<env>-<admin>-db. A repeated request for the same pair returns the existing database.",
        note: "Keep the endpoint in ordinary config and the login and password under DB_USER and DB_PASSWORD in Vault. The database appears automatically in PGaas. The guide presents this path for a quick experiment.",
        sources: ["pgaas/README.md", "pgaas/setup.md"],
      },
    },
  },
  signals: {
    label: "Signals by runtime",
    choices: {
      "Spring Boot": {
        title: "Inspect latency and database pool pressure",
        text: "In Grafana, use the p95 histogram to see how long slower requests take. Compare pending Hikari connections with active connections, then inspect PostgreSQL sessions in PGaas. Import dashboard 4701 or 12900 for JVM and Spring views.",
        command:
          'histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket{job="orders-service"}[5m])))\nhikaricp_connections_pending{job="orders-service"}',
        sources: ["monitoring/queries.md", "pgaas/README.md"],
      },
      "Node.js": {
        title: "Correlate request errors with structured logs",
        text: "Graph the 5xx rate over five minutes in Prometheus. Inspect /orders/:id as a route pattern and switch to Loki for individual events. In pino JSON, level 50 means error. Dashboard 11159 provides Node runtime panels.",
        command:
          'sum(rate(http_requests_total{job="orders-service",status=~"5.."}[5m]))',
        note: 'For Docker logs, select Loki and query {container="orders-service"} | json | level="50". For host logs, use the app label instead.',
        sources: ["monitoring/queries.md", "monitoring/README.md"],
      },
    },
  },
};
