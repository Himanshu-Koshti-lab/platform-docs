export const setup = {
  title: "Local setup",
  icon: "layers",
  group: "Platform workflows",
  intro:
    "Bring up the services in dependency order. These instructions describe the platform on a developer machine. Platform Atlas itself only needs Node.js.",
  steps: [
    {
      title: "Prepare the local machine",
      role: "Developer",
      body: "The source guides assume sibling checkouts under ~/Work, Docker with Compose, Java 25+ and Node 20+. Vault itself requires Java 21+.",
      actions: [
        "Clone monitoring-infrastructure, RPaaS, PGaas and vault-manager next to the service repository. The relative paths in the examples assume this layout.",
        "Check the port map before starting. Keep 8080 free for the local ServiceNow mock and 3000 for Grafana. The example Spring and Node services use 8081 and 3001 respectively.",
        "Choose how PostgreSQL will run. Local Compose can use the app’s own PostgreSQL on host port 5435. The kind example uses PGaas registry provisioning instead.",
      ],
      check:
        "Your account can run Docker and Compose, the required runtimes are available and the example ports are free.",
      sources: ["getting-started.md", "architecture.md", "pgaas/setup.md"],
    },
    {
      title: "Start monitoring",
      role: "monitoring-infrastructure",
      body: "Monitoring creates the Docker network that the app container will join. Start it before any service that depends on that network.",
      actions: [
        "From the monitoring-infrastructure checkout, run the start script. It waits for its services to become healthy.",
        "Open Grafana on 3000, Prometheus targets on 9090 and Alloy on 12345. The app appears after it exposes metrics and its scrape job is registered.",
      ],
      command:
        "cd ~/Work/monitoring-infrastructure\n./monitoring.sh start\n./monitoring.sh status",
      check:
        "The script reports healthy services and the monitoring-infrastructure_monitoring network exists.",
      sources: [
        "monitoring/setup.md",
        "getting-started.md",
        "troubleshooting.md",
      ],
    },
    {
      title: "Start release management",
      role: "RPaaS",
      body: "RPaaS has a web UI and API, plus PostgreSQL and a local ServiceNow mock. The mock lets the release workflow run on a developer machine.",
      actions: [
        "Copy the development environment template and install the repo’s Node dependencies.",
        "Start its Postgres and ServiceNow mock with npm run up. Start the API and web UI with npm run dev.",
        "Open the UI at localhost:5173 and use a documented development user. The API listens on 4000, the database on 5432, and the ServiceNow mock on 8080.",
      ],
      command:
        "cd ~/Work/RPaaS\ncp .env.example .env\nnpm install\nnpm run up\nnpm run dev",
      check:
        "From another terminal, curl localhost:4000/api/health/db. For a local ServiceNow problem, check /api/health/servicenow on the API.",
      sources: [
        "rpaas/setup.md",
        "rpaas/troubleshooting.md",
        "getting-started.md",
      ],
    },
    {
      title: "Start the database console",
      role: "PGaas",
      body: "The guides follow PGaas 0.14.1. The local console runs on the host and connects to PostgreSQL using published ports.",
      actions: [
        "Start PGaas’s Compose dependencies. Build its frontend before running the backend so the dashboard assets are available.",
        "On first start, supply PGAAS_ADMIN_PASSWORD with at least 12 characters. PGaas creates its first admin. On subsequent starts this bootstrap value is unnecessary.",
        "Sign in at localhost:8090. Under Users, give each service team member a viewer login. For kind, the documented alternative uses make deploy and make port-forward on 8102. Registry provisioning is enabled there.",
      ],
      command:
        "cd ~/Work/PGaas\ndocker compose up -d\ncd frontend && npm install && npm run build && cd ..\ncd backend\n# Supply the first-start admin password via the environment.\n./mvnw spring-boot:run",
      check:
        "The backend responds at localhost:8090/actuator/health and the viewer can open database dashboards.",
      sources: ["pgaas/setup.md", "pgaas/troubleshooting.md"],
    },
    {
      title: "Start Vault and verify the stack",
      role: "vault-manager",
      body: "With all four platforms on one machine, Vault needs a different API port and UI port from its standalone defaults.",
      actions: [
        "Start Vault’s Postgres on 5434. Package the backend and run the jar with PORT=8085.",
        "In a second terminal start its frontend on 5175. Set VAULT_API_TARGET and VITE_PUBLIC_VAULT_URL to http://localhost:8085 for the local setup.",
        "Check the health endpoint before starting the service team’s app. Vault can be healthy while an individual client still has the wrong environment or missing keys.",
      ],
      command:
        "cd ~/Work/vault-manager\ndocker compose up -d\ncd backend && ./mvnw package -DskipTests\nPORT=8085 java -jar target/vault-manager-*.jar",
      check:
        "The Vault API responds at localhost:8085/actuator/health and the admin UI opens on 5175. Continue with Onboarding to request per-environment access.",
      sources: ["vault/setup.md", "getting-started.md", "vault/onboarding.md"],
    },
  ],
};
