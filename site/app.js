// Interactive architecture map for the landing page.
// Nodes are coloured by the platform they belong to. Every connection has its own path,
// so no two edges share a line. The current phase stays bright and the rest of the map dims.

const groups = {
  pgaas: { label: "PGaas" },
  app: { label: "Your app (kind)" },
  vault: { label: "Vault Manager" },
  mon: { label: "Monitoring" },
  release: { label: "Release" },
};

// id: [label, sublabel, group, x, y]
const participants = {
  pg: ["PGaas", "registry + console", "pgaas", 100, 130],
  agent: ["pgaas-agent", "next to the app", "pgaas", 310, 130],
  secret: ["Kubernetes Secret", "orders-service-db", "app", 545, 130],
  vault: ["Vault Manager", "secrets API", "vault", 790, 130],
  db: ["PostgreSQL", "orders-service-dev", "pgaas", 310, 290],
  app: ["orders-service", "Node.js / Express · :3001", "app", 545, 290],
  prom: ["Prometheus", "scrapes /metrics", "mon", 790, 290],
  grafana: ["Grafana", "dashboards", "mon", 1005, 290],
  client: ["API client", "HTTP", "app", 545, 420],
  alloy: ["Alloy", "collects logs", "mon", 790, 420],
  loki: ["Loki", "stores logs", "mon", 1005, 420],
  team: ["Release team", "owner + 2 approvers", "release", 100, 545],
  release: ["RPaaS", "release page", "release", 310, 545],
  now: ["ServiceNow", "RFC", "release", 545, 545],
  prod: ["Production", "prod environment", "release", 790, 545],
};

const W = 158;
const H = 50;
const APP_W = 186;
const APP_H = 58;
const size = id => (id === "app" ? [APP_W, APP_H] : [W, H]);

// Each edge leaves and enters at a fixed side (and offset along that side), so lines never merge.
// [a, b, sideA, offsetA, sideB, offsetB, route?]
const edgeSpecs = [
  ["agent", "pg", "left", 0, "right", 0],
  ["pg", "db", "bottom", 0, "left", 0],
  ["agent", "secret", "right", 0, "left", 0],
  ["secret", "app", "bottom", 0, "top", -30],
  ["app", "vault", "top", 45, "left", 0],
  ["client", "app", "top", 0, "bottom", 0],
  ["app", "db", "left", 0, "right", 0],
  ["prom", "app", "left", 0, "right", 0],
  ["app", "alloy", "bottom", 55, "left", 0],
  ["alloy", "loki", "right", 0, "left", 0],
  ["grafana", "prom", "left", 0, "right", 0],
  ["grafana", "loki", "bottom", 0, "top", 0],
  ["team", "release", "right", 0, "left", 0],
  ["release", "now", "right", 0, "left", 0],
  ["team", "prod", "bottom", 0, "bottom", 0, "below"],
];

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
  section.steps.map(([from, to, title, description], number) => ({ phase, number, from, to, title, description }))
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
const edgeElements = new Map();
let index = 0;
let timer = null;

function graphic(name, attributes, parent) {
  const element = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  parent.append(element);
  return element;
}

const edgeKey = (a, b) => [a, b].sort().join(":");
const directions = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };

function anchor(id, side, offset) {
  const [, , , x, y] = participants[id];
  const [w, h] = size(id);
  const [dx, dy] = directions[side];
  return { x: x + dx * w / 2 + (dy ? offset : 0), y: y + dy * h / 2 + (dx ? offset : 0), dx, dy };
}

function curve(start, end) {
  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  const pull = Math.max(24, distance * 0.42);
  const c1 = [start.x + start.dx * pull, start.y + start.dy * pull];
  const c2 = [end.x + end.dx * pull, end.y + end.dy * pull];
  return `M ${start.x} ${start.y} C ${c1} ${c2} ${end.x} ${end.y}`;
}

// Route below the release lane, with rounded corners.
function below(start, end) {
  const floor = 612;
  const r = 14;
  const toward = Math.sign(end.x - start.x);
  return `M ${start.x} ${start.y} V ${floor - r} Q ${start.x} ${floor} ${start.x + toward * r} ${floor}` +
    ` H ${end.x - toward * r} Q ${end.x} ${floor} ${end.x} ${floor - r} V ${end.y}`;
}

const specs = new Map(edgeSpecs.map(spec => [edgeKey(spec[0], spec[1]), spec]));

function connection(from, to) {
  const [a, b, sideA, offsetA, sideB, offsetB, route] = specs.get(edgeKey(from, to));
  let start = anchor(a, sideA, offsetA);
  let end = anchor(b, sideB, offsetB);
  if (from !== a) [start, end] = [end, start];
  return route === "below" ? below(start, end) : curve(start, end);
}

// Lanes and legend
const lanes = graphic("g", { class: "lanes" }, svg);
graphic("rect", { x: 8, y: 72, width: 1084, height: 400, rx: 14, class: "lane" }, lanes);
graphic("text", { x: 24, y: 94, class: "lane-label" }, lanes).textContent = "RUNTIME · KIND CLUSTER";
graphic("rect", { x: 8, y: 490, width: 1084, height: 142, rx: 14, class: "lane" }, lanes);
graphic("text", { x: 24, y: 512, class: "lane-label" }, lanes).textContent = "RELEASE";

const legend = graphic("g", { class: "legend" }, svg);
let legendX = 12;
for (const [id, { label }] of Object.entries(groups)) {
  const item = graphic("g", { class: `legend-item tone-${id}`, transform: `translate(${legendX} 30)` }, legend);
  graphic("rect", { x: 0, y: -7, width: 14, height: 14, rx: 4 }, item);
  const text = graphic("text", { x: 22, y: 0, "dominant-baseline": "central" }, item);
  text.textContent = label;
  legendX += 22 + text.getComputedTextLength() + 26;
}

// Edges
const definitions = graphic("defs", {}, svg);
const arrow = graphic("marker", { id: "flow-arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, definitions);
graphic("path", { d: "M 0 0 L 10 5 L 0 10 Z", class: "arrow-head" }, arrow);
const edgeLayer = graphic("g", { class: "map-edges" }, svg);
for (const [a, b] of edgeSpecs) {
  edgeElements.set(edgeKey(a, b), graphic("path", { d: connection(a, b) }, edgeLayer));
}
const activePath = graphic("path", { class: "active-path", "marker-end": "url(#flow-arrow)" }, svg);
const packet = graphic("circle", { class: "packet", r: 5 }, svg);
const motion = graphic("animateMotion", { dur: "1.4s", begin: "indefinite", fill: "freeze" }, packet);

// Nodes
for (const [id, [label, sublabel, group, x, y]] of Object.entries(participants)) {
  const [w, h] = size(id);
  const node = graphic("g", { class: `map-node tone-${group}${id === "app" ? " hub" : ""}` }, svg);
  graphic("rect", { x: x - w / 2, y: y - h / 2, width: w, height: h, rx: 9, class: "body" }, node);
  graphic("rect", { x: x - w / 2, y: y - h / 2 + 9, width: 4, height: h - 18, rx: 2, class: "accent" }, node);
  graphic("text", { x: x - w / 2 + 16, y: y - 7, class: "label", "dominant-baseline": "central" }, node).textContent = label;
  graphic("text", { x: x - w / 2 + 16, y: y + 11, class: "sublabel", "dominant-baseline": "central" }, node).textContent = sublabel;
  nodeElements.set(id, node);
}

function phaseMembers(phase) {
  const nodes = new Set();
  const links = new Set();
  for (const [from, to] of sections[phase].steps) {
    nodes.add(from);
    nodes.add(to);
    links.add(edgeKey(from, to));
  }
  return { nodes, links };
}

const STEP_MS = 4500;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const timeline = document.querySelector("#timeline");
const segments = [];
const phaseLabels = new Map();

// One segment per step, grouped by phase. Click any segment to jump there.
for (const [phase, section] of Object.entries(sections)) {
  const group = document.createElement("div");
  group.className = "tl-phase";
  group.style.flexGrow = section.steps.length;
  const label = document.createElement("span");
  label.className = "tl-label";
  label.textContent = section.label;
  const row = document.createElement("div");
  row.className = "tl-steps";
  group.append(label, row);
  timeline.append(group);
  phaseLabels.set(phase, group);
  section.steps.forEach(([, , stepTitle], number) => {
    const position = steps.findIndex(s => s.phase === phase) + number;
    const segment = document.createElement("button");
    segment.type = "button";
    segment.className = "tl-step";
    segment.title = `${section.label} ${number + 1}: ${stepTitle}`;
    segment.setAttribute("aria-label", segment.title);
    segment.append(Object.assign(document.createElement("span"), { className: "tl-fill" }));
    segment.addEventListener("click", () => go(position));
    row.append(segment);
    segments.push(segment);
  });
}

function render() {
  const step = steps[index];
  const { nodes, links } = phaseMembers(step.phase);
  jump.value = step.phase;
  counter.textContent = `${sections[step.phase].label} · Step ${step.number + 1} of ${sections[step.phase].steps.length} · ${index + 1}/${steps.length}`;
  title.textContent = step.title;
  description.textContent = `${participants[step.from][0]} → ${participants[step.to][0]}. ${step.description}`;
  for (const [id, node] of nodeElements) {
    node.classList.toggle("active", id === step.from || id === step.to);
    node.classList.toggle("dim", !nodes.has(id));
  }
  for (const [key, edge] of edgeElements) edge.classList.toggle("in-phase", links.has(key));
  const d = connection(step.from, step.to);
  activePath.setAttribute("d", d);
  motion.setAttribute("path", d);
  if (!reducedMotion) motion.beginElement();
  segments.forEach((segment, i) => {
    segment.classList.toggle("done", i < index);
    segment.classList.remove("current");
    if (i === index) {
      void segment.offsetWidth; // restart the fill animation
      segment.classList.add("current");
      segment.setAttribute("aria-current", "step");
    } else {
      segment.removeAttribute("aria-current");
    }
  });
  for (const [phase, group] of phaseLabels) group.classList.toggle("current", phase === step.phase);
  timeline.classList.toggle("playing", timer !== null);
  timeline.style.setProperty("--step-ms", `${STEP_MS}ms`);
  play.textContent = timer !== null ? "Pause" : "Play";
}

// Runs continuously: after the last step it starts over from the first.
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    index = (index + 1) % steps.length;
    schedule();
    render();
  }, STEP_MS);
}

function stop() {
  clearTimeout(timer);
  timer = null;
}

// Jumping keeps the current play state: if it is running, it continues from the new step.
function go(position) {
  index = (position + steps.length) % steps.length;
  if (timer !== null) schedule();
  render();
}

jump.addEventListener("change", () => go(steps.findIndex(step => step.phase === jump.value)));
previous.addEventListener("click", () => go(index - 1));
next.addEventListener("click", () => go(index + 1));
play.addEventListener("click", () => {
  if (timer !== null) stop();
  else schedule();
  render();
});

if (!reducedMotion) schedule();
render();
