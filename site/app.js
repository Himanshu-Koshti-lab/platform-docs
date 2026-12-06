const participants = {
  agent: ["pgaas-agent", 96, 112],
  pg: ["PGaas", 96, 232],
  secret: ["Kubernetes Secret", 286, 112],
  vault: ["Vault Manager", 480, 112],
  app: ["orders-service", 480, 232],
  db: ["PostgreSQL", 286, 232],
  client: ["API client", 480, 348],
  prom: ["Prometheus", 678, 112],
  alloy: ["Alloy", 678, 232],
  loki: ["Loki", 866, 232],
  grafana: ["Grafana", 866, 112],
  team: ["Release team", 96, 448],
  release: ["RPaaS", 286, 448],
  now: ["ServiceNow", 678, 448],
  prod: ["Production", 866, 448],
};

const sections = {
  database: { label: "PGaas provisioning", steps: [
    ["agent", "pg", "Request a database", "pgaas-agent authenticates with its app token and requests a database for orders-service in dev."],
    ["pg", "db", "Provision PostgreSQL", "PGaas gets or creates orders-service-dev-host-request-db."],
    ["pg", "agent", "Deliver signed credentials", "PGaas sends credentials to the callback URL recorded in its registry. The agent verifies the signed delivery."],
    ["agent", "secret", "Write the Kubernetes Secret", "The agent writes orders-service-db with DATABASE_URL, PG* and SPRING_DATASOURCE_* variables."],
    ["secret", "app", "Inject database connection settings", "Kubernetes supplies the Secret through envFrom. The kind configuration of the Node sample reads DATABASE_URL or PG*."],
  ] },
  vault: { label: "Vault startup", steps: [
    ["app", "vault", "Fetch application secrets", "The app calls POST /api/v1/secrets/fetch once at startup using its environment-specific client ID and secret. In kind, database credentials come from the Kubernetes Secret."],
    ["vault", "app", "Load secrets before serving traffic", "Vault returns the requested values and records SECRETS_READ. The configured loader stops startup if Vault is unreachable or a required key is missing."],
  ] },
  api: { label: "Application API", steps: [
    ["client", "app", "GET /orders/42", "An HTTP client calls the Express orders endpoint on port 3001."],
    ["app", "db", "Look up the order", "The pg pool runs SELECT * FROM orders WHERE id = $1 with 42 as the bound parameter."],
    ["db", "app", "Return the query results", "PostgreSQL returns the matching row, or an empty result when the ID is absent."],
    ["app", "client", "Send the JSON response", "Express serializes the first row or returns JSON null when the order does not exist."],
  ] },
  monitoring: { label: "Monitoring", steps: [
    ["prom", "app", "Scrape GET /metrics", "Prometheus scrapes the Node application every 15 seconds."],
    ["app", "alloy", "Collect structured logs", "Alloy reads JSON logs emitted by the application from configured stdout or files."],
    ["alloy", "loki", "Forward logs", "Loki indexes the streams so the team can find the logs for orders-service."],
    ["grafana", "prom", "Query metrics", "Grafana reads request-rate, latency and error metrics from Prometheus."],
    ["grafana", "loki", "Query logs", "Grafana Explore reads logs from Loki for the selected app and time range."],
    ["pg", "db", "Inspect database activity", "PGaas uses a separate read-only connection to inspect sessions, tables and database health."],
  ] },
  release: { label: "Production release", steps: [
    ["team", "release", "Record the release and evidence", "The team creates a versioned release, records the rollback version and attaches DEV and QA evidence."],
    ["release", "now", "Raise the production RFC", "RPaaS creates the ServiceNow change request with the deployment plan, window and two approvers."],
    ["team", "release", "Approve and schedule", "Both approvers approve the change from the release page before the production deployment is scheduled."],
    ["team", "prod", "Deploy and verify", "The team deploys in the approved window and checks Grafana, logs and PGaas."],
    ["team", "release", "Close the RFC", "The release owner records the outcome and updates the application definition with the deployed version."],
  ] },
};

const steps = Object.entries(sections).flatMap(([phase, section]) =>
  section.steps.map(([from, to, title, description]) => ({ phase, from, to, title, description }))
);

const svg = document.querySelector("#system-map");
const jump = document.querySelector("#jump");
const counter = document.querySelector("#counter");
const title = document.querySelector("#step-title");
const description = document.querySelector("#step-description");
const previous = document.querySelector("#prev");
const next = document.querySelector("#next");
const play = document.querySelector("#play");
const nodeElements = new Map();
const edges = new Map();
const width = 156;
const height = 46;
let index = 0;
let timer = null;

function graphic(name, attributes, parent) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  parent.append(element);
  return element;
}

function edgeKey(from, to) {
  return [from, to].sort().join(":");
}

function connection(from, to) {
  const [, x, y] = participants[from];
  const [, destX, destY] = participants[to];
  if (from === "team" && to === "prod") {
    return `M ${x} ${y + height / 2} V 491 H ${destX} V ${destY + height / 2}`;
  }
  if (x === destX) {
    const direction = Math.sign(destY - y);
    return `M ${x} ${y + direction * height / 2} V ${destY - direction * height / 2}`;
  }
  const direction = Math.sign(destX - x);
  const startX = x + direction * width / 2;
  if (y === destY) return `M ${startX} ${y} H ${destX - direction * width / 2}`;
  const vertical = Math.sign(destY - y);
  const enterY = destY - vertical * height / 2;
  const enterX = destX - direction * 45;
  return `M ${x} ${y + vertical * height / 2} V ${(y + destY) / 2} H ${enterX} V ${enterY}`;
}

const definitions = graphic("defs", {}, svg);
const arrow = graphic("marker", { id: "flow-arrow", viewBox: "0 0 10 10", refX: 10, refY: 5, markerWidth: 5, markerHeight: 5, orient: "auto" }, definitions);
graphic("path", { d: "M 0 0 L 10 5 L 0 10 Z", class: "arrow-head" }, arrow);
const edgeLayer = graphic("g", { class: "map-edges" }, svg);
for (const { from, to } of steps) {
  const key = edgeKey(from, to);
  if (!edges.has(key)) edges.set(key, graphic("path", { d: connection(from, to) }, edgeLayer));
}
const activePath = graphic("path", { class: "active-path", "marker-end": "url(#flow-arrow)" }, svg);
const packet = graphic("circle", { class: "packet", r: 5 }, svg);
const motion = graphic("animateMotion", { dur: "1.4s", begin: "indefinite", fill: "freeze" }, packet);

for (const [name, [label, x, y]] of Object.entries(participants)) {
  const node = graphic("g", { class: "map-node" }, svg);
  graphic("rect", { x: x - width / 2, y: y - height / 2, width, height, rx: 8 }, node);
  graphic("text", { x, y, "text-anchor": "middle", "dominant-baseline": "central" }, node).textContent = label;
  nodeElements.set(name, node);
}

function render() {
  const step = steps[index];
  jump.value = step.phase;
  counter.textContent = `${sections[step.phase].label} · Step ${index + 1} of ${steps.length}`;
  title.textContent = step.title;
  description.textContent = `${participants[step.from][0]} → ${participants[step.to][0]}. ${step.description}`;
  for (const [name, node] of nodeElements) {
    node.classList.toggle("active", name === step.from || name === step.to);
  }
  const d = connection(step.from, step.to);
  activePath.setAttribute("d", d);
  motion.setAttribute("path", d);
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) motion.beginElement();
  previous.disabled = index === 0;
  next.disabled = index === steps.length - 1;
  play.textContent = timer !== null ? "Pause" : next.disabled ? "Replay" : "Play";
}

function stop() {
  clearInterval(timer);
  timer = null;
}

jump.addEventListener("change", () => {
  stop();
  index = steps.findIndex(step => step.phase === jump.value);
  render();
});
previous.addEventListener("click", () => {
  stop();
  index -= 1;
  render();
});
next.addEventListener("click", () => {
  stop();
  index += 1;
  render();
});
play.addEventListener("click", () => {
  if (timer !== null) {
    stop();
  } else {
    if (next.disabled) index = 0;
    timer = setInterval(() => {
      index += 1;
      if (index === steps.length - 1) stop();
      render();
    }, 4500);
  }
  render();
});

render();
