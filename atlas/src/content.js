export const components = {
  app: [
    "orders-service",
    "Application",
    "box",
    "violet",
    "The example service handles orders with Spring Boot or Node.js. Its kebab-case name ties the same application to credentials, metrics, database sessions and release records.",
    "Read code and configuration from the app repository. At startup, load secrets and connect to PostgreSQL. Monitoring observes the running service, while the team records releases in RPaaS.",
    "app-integration-flow.md",
  ],
  repo: [
    "Application repo",
    "Source code",
    "branch",
    "slate",
    "The service team keeps code, dependencies, deployment configuration and the RPaaS application file together.",
    "The application file identifies the owning team, repository URL, default branch and environment URLs. Import it into RPaaS so every release points back to its source.",
    "rpaas/README.md",
  ],
  vault: [
    "vault-manager",
    "Secrets",
    "key",
    "amber",
    "Keeps separate secret values and read credentials for each application and environment.",
    "The service makes one request at startup. A missing key or an unavailable vault stops startup. Already-running instances use the values they loaded.",
    "vault/onboarding.md",
  ],
  pg: [
    "PGaas",
    "Database",
    "db",
    "blue",
    "Provides a read-only view of PostgreSQL health, tables and sessions. In kind, it also provisions the application database.",
    "For existing PostgreSQL, PGaas connects with pgaas_reader. In kind, pgaas-agent requests the database and writes credentials to the <app>-db Kubernetes Secret. The pod loads it with envFrom.",
    "pgaas/README.md",
  ],
  mon: [
    "Monitoring",
    "Observability",
    "pulse",
    "mint",
    "Prometheus collects metrics, Alloy forwards logs to Loki, and Grafana lets the team explore both.",
    "Prometheus pulls /actuator/prometheus or /metrics every 15 seconds. Alloy reads labeled container output or files under app-logs/<app>/. These signals also support release evidence.",
    "monitoring/README.md",
  ],
  rp: [
    "RPaaS",
    "Releases",
    "layers",
    "rose",
    "Gives each version a release page with its change window, rollback version and test evidence.",
    "The team imports application metadata and uploads DEV and QA evidence. For a prod environment, RPaaS raises the change request in ServiceNow and tracks two approvals.",
    "rpaas/README.md",
  ],
  env: [
    "DEV · QA · PROD",
    "Environments",
    "globe",
    "slate",
    "Each named environment has its own URL in RPaaS and its own scoped Vault credential.",
    "DEV and QA supply evidence for a production change. An application with prod in its environment list requires a ServiceNow request for change (RFC).",
    "rpaas/README.md",
  ],
};

export const workflows = {
  onboard: {
    title: "Onboarding",
    icon: "join",
    group: "Application lifecycle",
    intro:
      "Connect a new service to the four platforms and verify each integration before go-live.",
    steps: [
      {
        title: "Prepare the workspace",
        role: "Service team",
        body: "Choose one lowercase kebab-case name. Install Docker with Compose, Java 25+ and Node 20+. Start monitoring first to create the shared network, then RPaaS, PGaas and Vault. Check health and choose free ports, such as 8081 for Spring or 3001 for Node.",
        actions: [
          "Use the same app ID in the container name, metrics job, log folder, Vault application, PGaas registry and RPaaS record. The examples use orders-service.",
          "Clone monitoring-infrastructure, RPaaS, PGaas and vault-manager as sibling directories. Start monitoring first. Its Compose project creates the external network the app joins.",
          "Start RPaaS with its Postgres and local ServiceNow mock. Start the PGaas backend after building its frontend. For Vault, run the API on 8085 and UI on 5175 to avoid RPaaS port conflicts.",
        ],
        command:
          "~/Work/monitoring-infrastructure/monitoring.sh status\ncurl localhost:4000/api/health/db\ncurl localhost:8090/actuator/health\ncurl localhost:8085/actuator/health",
        check:
          "The monitoring stack reports healthy services and all three health endpoints respond. A missing monitoring network means the app was started before monitoring.",
        sources: [
          "getting-started.md",
          "architecture.md",
          "onboarding/checklist.md",
          "monitoring/setup.md",
          "rpaas/setup.md",
          "pgaas/setup.md",
          "vault/setup.md",
        ],
      },
      {
        title: "Request environment access",
        role: "Service team + Vault admin",
        body: "List the owner, contact, runtime, environments and case-sensitive key names in the onboarding ticket. Share values privately. The admin creates the application and hands over one read credential per environment through a secret store.",
        actions: [
          "The service owner supplies a team contact, the environments, runtime location, case-sensitive key names, and who will provide the values. Keep URLs, hostnames and ports in ordinary configuration.",
          "The Vault admin creates the app and enters values in each environment tab. Each client credential can read only that app and environment. The client secret is visible once.",
          "Deliver the credential privately into the team's secret store. For local development, use a Git-ignored .env. Use the in-cluster Service or an HTTPS Vault URL in production.",
        ],
        check:
          "The response to a credential check identifies the expected app and environment and contains an empty missing list. The admin can find the corresponding read in the audit log.",
        command:
          'curl -s "$VAULT_URL/api/v1/secrets?keys=DB_USER,DB_PASSWORD" \\\n  -H "X-Vault-Client-Id: $VAULT_CLIENT_ID" \\\n  -H "X-Vault-Client-Secret: $VAULT_CLIENT_SECRET" | jq \'{application, environment, missing}\'',
        note: "The check uses the guide’s self-managed Postgres keys. For a registry database, request only the other keys the application actually needs.",
        sources: ["vault/onboarding.md"],
      },
      {
        title: "Configure the application",
        role: "Service team",
        body: "Set VAULT_URL, VAULT_CLIENT_ID and VAULT_CLIENT_SECRET. Spring loads secrets through VaultEnvironmentPostProcessor before its context starts. Node calls its loader before importing db.js. Expose metrics through Actuator and Micrometer or Node middleware, and emit structured logs.",
        actions: [
          "Choose your stack below to see its loader, pool settings, dependencies and launch commands. Replace orders-service, package names and ports with the values for your project.",
          "Choose the Vault URL as seen by the app. On the host it is localhost:8085. A container in the local Compose example uses host.docker.internal:8085.",
          "Have the loader fetch only required keys before opening a pool or listening for traffic. A missing key, 401 or unreachable Vault stops startup. Startup logs may contain key names.",
        ],
        check:
          "Start the app with the intended environment credential. Its metrics endpoint returns metric lines, and the Vault admin sees SECRETS_READ for the same client ID.",
        panel: "stack",
        sources: [
          "onboarding/springboot.md",
          "onboarding/node.md",
          "vault/README.md",
          "vault/troubleshooting.md",
        ],
      },
      {
        title: "Connect PostgreSQL",
        role: "Service team + PGaas admin",
        body: "In kind, submit an app, environment and agent callback URL to registry/databases.json. The admin issues a token. Deploy pgaas-agent and load the resulting <app>-db Secret with envFrom. For your own Postgres, keep its password in Vault and register a read-only role in pgaas-servers.yml. Ask the admin for viewer access.",
        actions: [
          "Identify who runs PostgreSQL. The registry, an existing database, and a manually provisioned database have different credential and registration paths.",
          "Choose the matching path below. Ask a PGaas admin to create a viewer login for each team member who needs dashboard access.",
        ],
        panel: "database",
        check:
          "In PGaas, select the app server and database. Check the server is up and find application connections under Info → Sessions. Registry delivery also needs Ready and Delivered.",
        sources: [
          "pgaas/README.md",
          "pgaas/setup.md",
          "pgaas/troubleshooting.md",
        ],
      },
      {
        title: "Register monitoring and releases",
        role: "Service team",
        body: "Add the scrape job in prometheus.yml and reload Prometheus. Label container stdout for Alloy or configure a host log file. In the app repo, fill in rpaas/<app>.json with owner, version, repository and environment URLs. Import it and create the first release.",
        actions: [
          "Inside Docker, join monitoring-infrastructure_monitoring, label the container monitoring.logs=true and scrape the container name. On the host, bind the app to 0.0.0.0, scrape host.docker.internal and write JSON lines under app-logs/orders-service/.",
          "Add the job under scrape_configs in monitoring-infrastructure/prometheus/prometheus.yml. Use /actuator/prometheus for Spring and /metrics for Node. Reload Prometheus.",
          "Copy the RPaaS JSON into rpaas/orders-service.json in the app repo. Set owner team and email, default branch, repository URL, current production version, environment names and URLs, and ServiceNow assignment group and configuration item. Import the file in RPaaS.",
        ],
        command:
          "curl -X POST http://localhost:9090/-/reload\ncd ~/Work/RPaaS\nnpm run db:import -- ~/Work/orders-service/rpaas/orders-service.json",
        files: [
          "code/monitoring/prometheus-job.yml",
          "code/rpaas/rpaas-application.json",
        ],
        check:
          "The app appears in the Prometheus targets list and the RPaaS application list. An existing RPaaS record needs --replace for an update.",
        sources: ["monitoring/README.md", "rpaas/README.md"],
      },
      {
        title: "Verify the integrations",
        role: "Service team + Vault admin",
        body: "Confirm the expected Vault client records SECRETS_READ with no missing keys. Look for a target marked UP, recent JSON logs in Loki, an available database in PGaas and a release page in RPaaS. Repeat Vault checks with the QA and production credentials.",
        actions: [
          'Find orders-service under Prometheus targets. Query up{job="orders-service"} and expect 1. In Grafana Explore select Loki and query {container="orders-service"} for Docker or {app="orders-service"} for host logs.',
          "Check Info → Sessions in PGaas for the app’s pool. Open its RPaaS release page and confirm that the version matches the intended build.",
          "Before go-live, verify production keys and the production client ID separately. Check Vault audit for SECRETS_READ and look for leaked values in application logs. Use the onboarding checklist in the ticket or PR.",
        ],
        check:
          "The service loads secrets, serves requests, reports metrics and logs, connects to the expected database and has a traceable release record.",
        sources: [
          "onboarding/checklist.md",
          "vault/onboarding.md",
          "monitoring/README.md",
          "onboarding/node.md",
          "onboarding/springboot.md",
        ],
      },
    ],
  },
  deploy: {
    title: "Deployment",
    icon: "rocket",
    group: "Application lifecycle",
    intro:
      "Follow a merged change through DEV, QA and the approved production window.",
    steps: [
      {
        title: "Build and record the release",
        role: "Code merge",
        body: "Build and test the change using the project toolchain, such as ./mvnw verify or npm test. Create a release in RPaaS with the package version, a different rollback version, notes, timezone and a future change window.",
        actions: [
          "Use the merged project's build and test toolchain. For Spring Boot the guide uses ./mvnw verify as build evidence. For Node it uses npm test. The Compose examples build local images.",
          "On the application page choose New release. If the new build is 1.1.0, enter 1.1.0 and a different known rollback version, such as 1.0.0. Match the release version to pom.xml or package.json.",
          "Choose a future date and deployment window in an IANA timezone, and add at least one release note. RPaaS uses these fields for the release and change request.",
        ],
        check:
          "The versioned release page opens with the correct rollback version, timezone and window.",
        note: "The repository illustrates a merge followed by build and test. It does not identify the CI provider, branch trigger, image registry or promotion job.",
        sources: [
          "rpaas/README.md",
          "app-integration-flow.md",
          "onboarding/springboot.md",
          "onboarding/node.md",
        ],
      },
      {
        title: "Validate in DEV",
        role: "DEV",
        body: "Deploy to DEV and exercise the service. Save evidence of a passing build, a Prometheus target marked UP and a Grafana smoke test with requests and zero 5xx responses. Upload it to the DEV evidence section.",
        actions: [
          "Deploy the build with the DEV credential. Exercise a route and verify that the metrics endpoint exposes counters for the app.",
          "Check the app target in Prometheus. Capture the passing build, target UP, and the Grafana dashboard showing smoke-test traffic with zero 5xx errors.",
          "Upload the images to DEV evidence on the release page. RPaaS accepts PNG, JPEG, GIF and WebP, up to 10 MB each and 20 images per section.",
        ],
        command: 'up{job="orders-service"}',
        check:
          "The PromQL result is 1 and the DEV evidence is visible on the release. Choose a dashboard time range that covers the actual test.",
        sources: [
          "rpaas/README.md",
          "monitoring/README.md",
          "monitoring/queries.md",
        ],
      },
      {
        title: "Collect QA evidence",
        role: "QA",
        body: "Deploy to QA and run the tests. Capture results, p95 latency and errors in Grafana, logs in Loki and migration results in PGaas. Upload QA evidence. Both evidence sections become read-only once the RFC is raised.",
        actions: [
          "Use the QA credential for the same application build. Run QA tests and retain their report.",
          "In Grafana, inspect p95 response latency and error rate during the test. Check Loki for ERROR logs and the PGaas Tables view for the result of any migrations.",
          "Upload QA evidence to its own section. Review both DEV and QA attachments before raising the RFC because ServiceNow receives the evidence at that point.",
        ],
        check:
          "Both evidence sections have the expected images for this version. The guide supplies sample signals but leaves acceptance thresholds and the QA test suite to the project.",
        sources: [
          "rpaas/README.md",
          "vault/onboarding.md",
          "monitoring/queries.md",
          "pgaas/README.md",
        ],
      },
      {
        title: "Schedule the change",
        role: "Production approval",
        body: "For an app with a prod environment, raise a ServiceNow RFC from the release. Supply justification, implementation and test plans, risk and impact. Select two distinct approvers other than the requester. Both must approve before the RFC becomes Scheduled. Apps without prod deploy in their release window and skip the RFC.",
        actions: [
          "Check the imported environment list. An entry named prod enables the RFC flow. Apps without prod deploy in their release window and skip the production approval steps.",
          "On the release page choose Raise RFC. Enter the reason, implementation and test plans, risks and impact. Include the backout version and how to check the deployment.",
          "Select two different active users other than the requester. Each signs in and approves or rejects with a comment. The requester can track the result on the release.",
        ],
        check:
          "Two approvals put the RFC into Scheduled. A disabled Raise RFC control can indicate missing evidence or an app without a prod environment.",
        files: ["code/rpaas/rpaas-application.json"],
        sources: ["rpaas/README.md", "rpaas/troubleshooting.md"],
      },
      {
        title: "Roll out and observe",
        role: "PROD",
        body: "Start implementation in the approved window. The example pulls the image and runs Docker Compose. Confirm the target is UP, watch errors, logs and p95 latency for 15 minutes, and check PGaas for blocked sessions and applied migrations.",
        actions: [
          "During the approved window, select Start implementation on the release page. The guide’s example implementation uses Docker Compose with the intended image version.",
          "Check Prometheus for target UP and observe 5xx rate, p95 latency and error logs for 15 minutes. The monitoring guide suggests a Last 30 minutes dashboard view for comparison with the previous release.",
          "Open PGaas and check for blocked sessions and the expected table changes after migration. Use the evidence to decide whether to complete the release or apply its backout plan.",
        ],
        command: "docker compose pull\ndocker compose up -d",
        note: "These are the repository’s illustrative Compose commands. The image selection, production credentials and cluster rollout strategy are deployment-specific.",
        check:
          "The new version serves traffic during the approved window, metrics and logs are visible, and the database shows the expected state.",
        sources: ["rpaas/README.md", "monitoring/README.md", "pgaas/README.md"],
      },
      {
        title: "Back out or close",
        role: "Release owner",
        body: "If backout is needed, redeploy the recorded rollback version. The example calls for restoring a database backup if a migration ran. Close the RFC with the outcome and notes, then re-import the application file with --replace so its version matches production.",
        actions: [
          "If the release needs backout, redeploy the version recorded in the rollback field. The example implementation plan calls for restoring the database backup if a migration ran.",
          "Review Grafana, Loki and PGaas after deployment or rollback. Capture the observed outcome in the RFC notes.",
          "Close the RFC as Successful, Successful with issues or Unsuccessful. Update the application definition to the version actually running in production and re-import it with --replace.",
        ],
        command:
          "cd ~/Work/RPaaS\nnpm run db:import -- ~/Work/orders-service/rpaas/orders-service.json --replace",
        check:
          "The RFC has a final outcome and the application record reflects the version left in production.",
        note: "The guide names a database backup as the restore source. Backup selection, restore commands, recovery objectives and an automated rollback trigger are undocumented.",
        sources: ["rpaas/README.md"],
      },
    ],
    gap: "The guides start at code merge and show local build examples. They leave branch-specific CI triggers, artifact promotion, automated rollout gates and database backup/restore commands unspecified.",
  },
  retire: {
    title: "Offboarding",
    icon: "exit",
    group: "Application lifecycle",
    intro:
      "Follow the documented retirement steps with the service team, Vault admin and resource owners.",
    steps: [
      {
        title: "Remove the service",
        role: "Service team",
        body: "Remove the application and its VAULT_* settings from every environment. Dependency discovery, consumer sign-off and traffic draining are gaps in the retirement guide.",
        actions: [
          "Use the app ID to locate its RPaaS environment records, Vault clients, Prometheus job and PGaas database entry. These records identify documented integrations. The repository has no downstream consumer inventory or dependency sign-off process.",
          "The Vault offboarding guide assigns removal of the app and its VAULT_* settings in every environment to the service team. Its steps begin at removal.",
          "The guide supplies no procedure for moving traffic, draining existing requests, removing DNS or confirming zero consumers. Those decisions need the service’s own operating procedure.",
        ],
        check:
          "Account for the environments named in the app record. The repository provides no acceptance test for traffic removal.",
        files: ["code/rpaas/rpaas-application.json"],
        sources: ["vault/onboarding.md", "architecture.md"],
      },
      {
        title: "Revoke access",
        role: "Vault admin",
        body: "Revoke every environment credential and check the audit log for further reads. Once reads have stopped, delete the Vault application. This permanently deletes its secrets and credentials.",
        actions: [
          "The Vault admin revokes every client credential issued to the application, including separate DEV, QA and PROD credentials.",
          "Check the audit log for further reads. The app fetches secrets once per startup, so a quiet log by itself cannot establish that all running instances stopped.",
          "After the revocation check, the admin deletes the Vault application. Deletion also removes its secrets and credentials permanently. Owners of the underlying values then rotate or remove them.",
        ],
        check:
          "No further reads appear for the retired clients. The guide specifies no waiting period or platform-wide identity deprovisioning checklist.",
        sources: ["vault/onboarding.md"],
      },
      {
        title: "Clean up dependent resources",
        role: "Resource owners",
        body: "Rotate or remove the underlying values. Remove the Prometheus scrape job and the PGaas entry. Removing a database registry entry stops requests and deliveries but leaves the database in place. Wiping or deleting it is a separate, irreversible PGaas admin action.",
        actions: [
          "Remove the Prometheus scrape job and the app’s PGaas entry. For a watched external database, PGaas reads the server list at backend startup. For a registry app, remove the entry from registry/databases.json.",
          "Removing a registry entry stops further requests and credential delivery. The database remains. Wipe empties it while retaining the database, login and password. Delete removes the database. Both actions are irreversible and belong to a PGaas admin.",
          "The offboarding instructions do not prescribe wiping or deleting data, reclaiming volumes, removing agent resources, or revoking team viewer accounts. Record those as open decisions for the owners.",
        ],
        check:
          "Distinguish removal from monitoring or the registry from deletion of application data. The repository documents no database retention period or mandatory disposal date.",
        sources: ["vault/onboarding.md", "pgaas/README.md"],
      },
      {
        title: "Notify release owners",
        role: "Service team",
        body: "Tell the RPaaS owners that the application is retired. The guide ends at notification and gives no deletion or archival procedure for release records.",
        actions: [
          "Tell the RPaaS owners that the app is retired. The documented sequence ends at notification. It gives no RPaaS archive status or release-record deletion command.",
          "The documented monitoring stack keeps metrics and logs for 15 days during normal operation. Removing a scrape job stops new scrapes. The guide supplies no separate retirement archive or evidence export policy.",
        ],
        check:
          "The release owners have been notified. Database backups, Vault audit history and ServiceNow evidence still require retention decisions outside this guide.",
        sources: ["vault/onboarding.md", "monitoring/README.md"],
      },
    ],
    gap: "The monitoring guide specifies 15 days for metrics and logs. The retirement guide leaves consumer sign-off, traffic draining, Kubernetes cleanup, database retention, and archival of audit and release records unspecified.",
  },
  ops: {
    title: "Operations",
    icon: "pulse",
    group: "Platform workflows",
    intro:
      "Trace the day-to-day work behind database provisioning, secret rotation and service health.",
    steps: [
      {
        title: "Provision a database in kind",
        role: "PGaas",
        body: "Merge the registry entry and issue the app token. The agent requests a database, PGaas delivers signed credentials to the registered URL, and the agent writes the Secret. For a pod waiting on its Secret, inspect the agent logs, /status and the Registry delivery column.",
        actions: [
          "Submit one registry entry per app and environment. PGaas reads main every two minutes or when an admin selects Sync now. The callback URL must name the agent Service in the correct namespace.",
          "Once the entry is visible, an admin issues its app token. Deploy the agent with the token in <app>-pgaas-token. It authenticates to PGaas, which provisions the database and sends the signed credentials to the registered URL.",
          "The agent verifies delivery and writes <app>-db. Kubernetes can start the app pod once envFrom resolves that Secret. A 503 immediately after PGaas startup may clear on the agent’s retry.",
        ],
        command:
          "kubectl -n orders-service logs deploy/orders-service-pgaas-agent",
        check:
          "Ready confirms database creation. Delivered confirms the separate callback succeeded. For Failed delivery inspect Service name and namespace, then resend.",
        files: [
          "code/pgaas/registry-entry.json",
          "code/pgaas/pgaas-agent.yaml",
        ],
        sources: ["pgaas/README.md", "pgaas/troubleshooting.md"],
      },
      {
        title: "Rotate a credential or value",
        role: "vault-manager",
        body: "Generate a replacement credential, deploy it, and wait until the old credential’s Last used stops changing. Disable and revoke the old one. For a value change, update Vault, restart the application and verify SECRETS_READ. Track production changes in RPaaS.",
        actions: [
          "For planned credential rotation, generate the replacement, store it and deploy with it. When Last used for the old credential stops changing, the admin disables it and then revokes it.",
          "For a secret value change, update the environment’s value. Restart the application to load the new version. A production change belongs in the RPaaS release notes and RFC implementation plan.",
          "For a leaked client credential, the admin revokes it immediately, issues a replacement and rotates each underlying value it could read. Running processes retain their old values until restarted.",
        ],
        check:
          "The audit log shows SECRETS_READ by the new client after startup. If adding a required key, create it in every environment before deploying code that requests it.",
        sources: [
          "vault/onboarding.md",
          "vault/README.md",
          "vault/troubleshooting.md",
        ],
      },
      {
        title: "Investigate service health",
        role: "Monitoring",
        body: "Start with the target in Prometheus. Check the scrape path, network and bound address if it is DOWN. Use Grafana for request rate, p95 latency and errors. Search Loki by container or app label and inspect PGaas for blocked database sessions.",
        actions: [
          "Start with the scrape target. A 404 suggests the wrong path or missing Spring instrumentation. A lookup failure points to the container name or shared network. For host timeouts, check listen address and firewall reachability.",
          "Use the queries for your runtime. Compare request rate and p95 with errors for the same interval. In Loki, Spring ECS logs expose log_level, and Node pino uses numeric level 50 for errors.",
          "Check PGaas Info → Sessions for long transactions and Tables for sequential scans or dead rows. For Spring compare pending and active Hikari connections with the database sessions. These are clues for investigation, not automatic failure thresholds.",
        ],
        check:
          "Use the same app name, environment and time interval across logs, metrics and database views. A target marked UP establishes that scraping works; it does not test every route.",
        panel: "signals",
        sources: [
          "monitoring/queries.md",
          "monitoring/troubleshooting.md",
          "pgaas/README.md",
          "monitoring/README.md",
        ],
      },
      {
        title: "Resolve a stalled release",
        role: "RPaaS",
        body: "If Raise RFC is disabled, check for a prod environment and both evidence uploads. Verify that the change window is in the future and the approvers are distinct active users. Check the ServiceNow mock if the local integration is unavailable.",
        actions: [
          "For an import failure, verify lowercase letters, digits and dashes and avoid reserved RPaaS IDs. Re-importing an existing app needs --replace.",
          "When release creation fails, compare the window start to the current time in the release timezone. If Raise RFC is disabled, check prod and both evidence sections.",
          "For an approver error, pick two different active users who are not the requester. If the local ServiceNow health check returns 503, start the RPaaS dependencies with npm run up.",
        ],
        check:
          "Reopen the release page and confirm its current state before continuing with approvals or implementation.",
        sources: [
          "rpaas/troubleshooting.md",
          "rpaas/README.md",
          "rpaas/setup.md",
        ],
      },
      {
        title: "Stop the local stack",
        role: "Local development",
        body: "Stop monitoring with monitoring.sh stop, run npm run down for RPaaS, then stop Compose and the locally running PGaas and Vault processes. The documented shutdown keeps data in Docker volumes.",
        actions: [
          "Stop the monitoring stack with monitoring.sh stop. In the RPaaS checkout, run npm run down and interrupt the dev process.",
          "In PGaas and vault-manager, stop the Compose services and interrupt the locally running backend and UI processes.",
          "For a subsequent startup, follow the same order as initial setup. Vault must be available before an app starts with its loader enabled.",
        ],
        check:
          "These local stop procedures keep data in Docker volumes. Application retirement and deletion of provisioned databases are separate workflows.",
        sources: [
          "getting-started.md",
          "monitoring/setup.md",
          "rpaas/setup.md",
          "pgaas/setup.md",
          "vault/setup.md",
        ],
      },
    ],
  },
  runtime: {
    title: "Runtime walkthrough",
    group: "Architecture",
    icon: "branch",
    intro:
      "Follow orders-service from database provisioning to its first API response and the signals engineers use to verify it.",
    steps: [
      {
        title: "Prepare the database",
        role: "Before pod startup",
        body: "In kind, PostgreSQL must exist and its login must reach the app namespace before Kubernetes can start the application container.",
        actions: [
          "pgaas-agent sends an authenticated request for orders-service in dev. PGaas returns 202 Accepted and gets or creates orders-service-dev-host-request-db.",
          "PGaas delivers signed credentials only to the URL registered for that app and environment. The agent verifies them and writes orders-service-db.",
          "The pod reads that Secret through envFrom. Spring can use SPRING_DATASOURCE_* directly. A Node pool can read DATABASE_URL or PG* when configured for the registry path.",
        ],
        check:
          "The registry shows Ready and Delivered. A pod waiting in CreateContainerConfigError may still be waiting for its Secret.",
        sources: [
          "app-integration-flow.md",
          "pgaas/troubleshooting.md",
          "pgaas/README.md",
        ],
        files: ["code/pgaas/pgaas-agent.yaml"],
        exchanges: [
          ["pgaas-agent", "PGaas", "App token and database request"],
          ["PGaas", "Agent Service", "Signed credential delivery"],
          ["pgaas-agent", "Kubernetes Secret", "Verified database settings"],
          [
            "Kubernetes Secret",
            "Application pod",
            "Environment variables at startup",
          ],
        ],
      },
      {
        title: "Load startup configuration",
        role: "Application startup",
        body: "Choose the credential for this environment before the service starts. Vault checks the app identity and returns the requested secret keys.",
        actions: [
          "For a self-managed database, the examples request DB_USER and DB_PASSWORD. In kind, database credentials come from the Kubernetes Secret. Vault can still supply other application secrets.",
          "Spring registers an EnvironmentPostProcessor before the application context. The Express example awaits its loader before requiring db.js, because importing that module constructs the pool.",
          "An authentication error, unavailable Vault or missing required key stops startup. A running instance keeps its loaded values until restart.",
        ],
        check:
          "Look for SECRETS_READ for the intended client ID and environment. Startup logs name keys without printing values.",
        sources: [
          "vault/README.md",
          "vault/onboarding.md",
          "onboarding/node.md",
        ],
        files: [
          "code/vault/node/vault.js",
          "code/vault/springboot/VaultEnvironmentPostProcessor.java",
        ],
        exchanges: [
          [
            "Application",
            "vault-manager",
            "Client credential and required key names",
          ],
          [
            "vault-manager",
            "Application",
            "Environment-specific secret values",
          ],
          ["Application", "PostgreSQL", "Configured connection pool"],
        ],
      },
      {
        title: "Handle an order request",
        role: "Express example",
        body: "With the local Node example running on port 3001, an API client can request an order by ID. PostgreSQL is the synchronous dependency in this route.",
        actions: [
          "GET /orders/42 matches /orders/:id. The metrics middleware wraps the request.",
          "The pg pool runs a parameterized query against orders and passes the ID as the bound parameter. Its application_name identifies this service in PostgreSQL sessions.",
          "The route logs the order ID and returns the first result as JSON. If the query finds no rows, it returns JSON null. The separate /health endpoint runs select 1.",
        ],
        command: "curl localhost:3001/health\ncurl localhost:3001/orders/42",
        check:
          "The health endpoint returns status UP when its query succeeds. The order example assumes the orders table exists. Its schema and seed data are outside the sample.",
        sources: ["onboarding/node.md"],
        files: [
          "code/app/node/app.js",
          "code/app/node/db.js",
          "code/monitoring/node/monitoring.js",
        ],
        exchanges: [
          ["API client", "Express route", "GET /orders/42"],
          ["Express route", "PostgreSQL", "Order ID bound to the query"],
          ["PostgreSQL", "Express route", "Matching rows"],
          ["Express route", "API client", "First row as JSON, or null"],
        ],
      },
      {
        title: "Observe the running service",
        role: "Independent observers",
        body: "Prometheus, Alloy and PGaas can observe the same request from different places. These integrations operate alongside the request handler.",
        actions: [
          "Prometheus scrapes aggregate counters and latency histograms every 15 seconds. A route pattern such as /orders/:id keeps the number of metric labels bounded.",
          "Alloy reads JSON lines from the labeled container or the configured host folder and forwards them to Loki. In Grafana, select the time window around the request.",
          "PGaas uses a read-only connection to PostgreSQL. Inspect Sessions to see the app’s connections and Tables to investigate database activity.",
        ],
        check:
          "The app appears in Prometheus, recent logs appear in Loki, and PGaas identifies the app’s sessions. Metrics and logs in the documented stack have a 15-day retention period.",
        sources: ["architecture.md", "monitoring/README.md", "pgaas/README.md"],
        panel: "signals",
        exchanges: [
          ["Prometheus", "Application", "Metrics scrape every 15 seconds"],
          ["Alloy", "Loki", "Collected application logs"],
          ["Grafana", "Prometheus and Loki", "Queries for a time window"],
          ["PGaas", "PostgreSQL", "Read-only inspection queries"],
        ],
      },
      {
        title: "Connect runtime evidence to a release",
        role: "Release owner",
        body: "RPaaS enters the picture when a person creates or reviews a release. The service can process an order without calling RPaaS or ServiceNow.",
        actions: [
          "Match the release version to pom.xml or package.json. The same app ID connects its release record to dashboards and the database view.",
          "Collect DEV and QA evidence after the relevant builds and tests. Attach the images before raising a production RFC.",
          "For the approval, rollout and backout sequence, open Deployment in the lifecycle navigation.",
        ],
        check:
          "A release reviewer can identify the build, rollback version, time window and evidence before deciding on the change.",
        sources: ["rpaas/README.md", "monitoring/README.md"],
        files: ["code/rpaas/rpaas-application.json"],
        exchanges: [
          ["Service team", "RPaaS", "Version, DEV evidence and QA evidence"],
          ["RPaaS", "ServiceNow", "Production change request"],
          ["Approvers", "Release page", "Two independent decisions"],
        ],
      },
    ],
  },
};
