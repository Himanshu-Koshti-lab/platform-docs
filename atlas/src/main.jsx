import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { setup } from "./local-setup";
import { components, workflows } from "./content";
import "./style.css";
import { Source } from "./Source";
const Library = React.lazy(() => import("./Library"));
import Workflow from "./Workflow";
import Applications from "./Applications";

const icons = {
  layers: "M3 8l9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
  box: "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10",
  map: "M4 3h6v6H4z M15 15h6v6h-6z M3 16h6v5H3z M7 9v4h11v2 M6 13v3",
  branch:
    "M6 7v10 M7 16c8 0 11-3 11-8 M6 3a2 2 0 1 0 .1 0 M6 17a2 2 0 1 0 .1 0 M18 4a2 2 0 1 0 .1 0",
  db: "M4 6c0-5 16-5 16 0s-16 5-16 0z M4 6v12c0 5 16 5 16 0V6 M4 12c0 5 16 5 16 0",
  key: "M14 4a5 5 0 1 1-2 9l-7 7H2v-4l8-7a5 5 0 0 1 4-5z M16 7h.01",
  pulse: "M2 12h5l3-8 4 16 3-8h5",
  globe:
    "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M3 12h18 M12 3c6 6 6 12 0 18-6-6-6-12 0-18z",
  book: "M3 4q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1z M12 5v15",
  join: "M4 5h10v4 M4 5v15h15V10 M12 9v7 M9 12h6",
  rocket:
    "M8 14c0-6 5-10 13-11 0 7-5 13-11 13z M8 10H5l-3 5 6-1 M15 16v3l-5 3 1-6 M5 18l-2 3 M15 8h.1",
  exit: "M13 4H4v16h9 M9 12h12m-4-4 4 4-4 4",
  file: "M5 3h9l5 5v13H5z M14 3v6h5 M8 13h7 M8 17h5",
  folder: "M3 5h7l2 3h9v12H3z",
  pointer: "M4 3l15 9-7 1-3 7z",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  close: "M5 5l14 14 M19 5L5 19",
  link: "M10 14l4-4 M9 16l-1 1a4 4 0 1 1-6-6l4-4a4 4 0 0 1 6 0 M15 8l1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0",
  chev: "m9 5 7 7-7 7",
  code: "m8 7-5 5 5 5 M16 7l5 5-5 5",
  warn: "m12 3 10 18H2z M12 9v5 M12 17h.01",
};
function Icon({ id, size = 18 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[id]} />
    </svg>
  );
}
const pages = {
  map: { title: "Application map", icon: "map", group: "Architecture" },
  applications: {
    title: "Applications",
    icon: "layers",
    group: "Architecture",
  },
  ...workflows,
  setup,
  sources: { title: "Source library", icon: "book", group: "Reference" },
};
const groups = [
  ["Architecture", ["map", "applications", "runtime"]],
  ["Application lifecycle", ["onboard", "deploy", "retire"]],
  ["Platform workflows", ["setup", "ops"]],
  ["Reference", ["sources"]],
];
function Stack() {
  return (
    <svg className="stack" viewBox="0 0 96 80" aria-hidden="true">
      <defs>
        <linearGradient id="top" x2="1" y2="1">
          <stop stopColor="#d3baff" />
          <stop offset="1" stopColor="#9874ff" />
        </linearGradient>
      </defs>
      {[28, 15, 2].map((y, i) => (
        <g key={y} transform={"translate(0 " + y + ")"}>
          <path
            d="M9 24 48 3 87 24 48 46Z"
            fill={i === 2 ? "url(#top)" : "#9470ea"}
            stroke="#dac7ff"
          />
          <path d="M9 24v6l39 22v-6z" fill="#7452c9" />
          <path d="M48 46v6l39-22v-6z" fill="#5438a9" />
        </g>
      ))}
      <path
        d="m38 25 10-5 10 5-10 6z"
        fill="none"
        stroke="white"
        strokeWidth="2"
      />
    </svg>
  );
}
const repositories = {
  vault: "vault-manager",
  pg: "PGaas",
  mon: "monitoring-infrastructure",
  rp: "RPaaS",
};
const related = {
  app: [
    ["Trace an order request", "runtime/3"],
    ["Choose an application stack", "onboard/3"],
  ],
  repo: [
    [
      "View the release metadata template",
      "sources/code/rpaas/rpaas-application.json",
    ],
    ["Register the application", "onboard/5"],
  ],
  vault: [
    ["Request Vault access", "onboard/2"],
    ["Trace startup", "runtime/2"],
    ["Rotate credentials", "ops/2"],
  ],
  pg: [
    ["Compare database options", "onboard/4"],
    ["Trace credential delivery", "runtime/1"],
  ],
  mon: [
    ["Diagnose metrics and logs", "ops/3"],
    ["Collect QA evidence", "deploy/3"],
  ],
  rp: [
    ["Schedule a production change", "deploy/4"],
    ["Resolve a stalled release", "ops/4"],
  ],
  env: [
    ["Validate DEV", "deploy/2"],
    ["Verify QA", "deploy/3"],
    ["Roll out to PROD", "deploy/5"],
  ],
};
function MapPage() {
  const [sel, select] = useState("app");
  const [name, type, icon, color, purpose, relations, path] = components[sel];
  return (
    <>
      <p className="intro">
        Explore how an application connects to the services that run, observe
        and release it.
      </p>
      <section className="mapcard">
        <div className="panelhead">
          <div>
            <Icon id="map" />
            <h2>Architecture explorer</h2>
          </div>
          <span className="metadata">7 components</span>
        </div>
        <div className="canvas">
          <div className="canvaslabel">
            <span /> SYSTEM TOPOLOGY
          </div>
          <div className="graph">
            <svg
              className="wires"
              viewBox="0 0 1000 300"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <g fill="none" strokeWidth="1.6" stroke="#847397">
                <path d="M240 75H325Q338 75 338 88V137Q338 150 351 150H500 M240 225H325Q338 225 338 212V163Q338 150 351 150 M760 75H675Q662 75 662 88V137Q662 150 649 150H500 M760 225H675Q662 225 662 212V163Q662 150 649 150" />
                <path d="M500 30V270" strokeDasharray="4 5" />
              </g>
            </svg>
            {Object.entries(components).map(
              ([id, [label, kind, glyph, tone]]) => (
                <button
                  key={id}
                  className={
                    "node " + id + " " + tone + (sel === id ? " active" : "")
                  }
                  onClick={() => select(id)}
                  aria-pressed={sel === id}
                >
                  {id === "app" ? (
                    <>
                      <Stack />
                      <strong>{label}</strong>
                      <small>Example application</small>
                    </>
                  ) : (
                    <>
                      <span className="nodeicon">
                        <Icon id={glyph} size={21} />
                      </span>
                      <span>
                        <strong>{label}</strong>
                        <small>{kind}</small>
                      </span>
                    </>
                  )}
                </button>
              ),
            )}
          </div>
        </div>
        <div className="canvasfoot">
          <Icon id="pointer" size={16} />
          Select a component to inspect its relationships.
        </div>
      </section>
      <section className="inspector" aria-live="polite">
        <div className="inspecthead">
          <div className={"tile " + color}>
            <Icon id={icon} size={24} />
          </div>
          <div>
            <span className="eyebrow">Component details</span>
            <h2>{name}</h2>
          </div>
          <span className="chip">{type}</span>
        </div>
        <div className="columns">
          <div>
            <h3>Purpose</h3>
            <p>{purpose}</p>
          </div>
          <div>
            <h3>Relationships</h3>
            <p>{relations}</p>
          </div>
        </div>
        <Source path={path} />
        {repositories[sel] && (
          <a
            className="source"
            href={"https://github.com/Himanshu-Koshti-lab/" + repositories[sel]}
          >
            <Icon id="branch" size={14} />
            {repositories[sel]} repository
          </a>
        )}
        <div className="related">
          <h3>Explore this connection</h3>
          {repositories[sel] && (
            <a href={"#applications/" + repositories[sel]}>
              View release and screenshot
            </a>
          )}
          {related[sel].map(([label, route]) => (
            <a key={route} href={"#" + route}>
              {label}
            </a>
          ))}
        </div>
      </section>
      <section className="inspector">
        <h2>Where the application runs</h2>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Runtime</th>
                <th>Networking and logs</th>
                <th>Database connection</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Docker Compose</th>
                <td>
                  Prometheus scrapes the container name on the shared monitoring
                  network. Alloy collects labeled stdout.
                </td>
                <td>
                  The app reaches its Postgres container on its internal port.
                  Host-run PGaas uses the published port, 5435 in the example.
                </td>
              </tr>
              <tr>
                <th>Host process</th>
                <td>
                  Listen on 0.0.0.0. Prometheus uses host.docker.internal. Alloy
                  reads the app’s JSON log file.
                </td>
                <td>
                  The local app connects to localhost:5435. Vault supplies the
                  self-managed database login.
                </td>
              </tr>
              <tr>
                <th>Kubernetes (kind)</th>
                <td>
                  The registry points to an agent Service in the application
                  namespace. PGaas is reachable locally on 8102 with
                  port-forwarding.
                </td>
                <td>
                  pgaas-agent writes a Secret for the pod. A database
                  port-forward exposes cluster Postgres on 15432 for local use.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Source path="architecture.md" />
        <Source path="pgaas/README.md" />
      </section>
    </>
  );
}
function App() {
  const [hash, setHash] = useState(location.hash.slice(1)),
    [menu, setMenu] = useState(false);
  const main = useRef(null);
  useEffect(() => {
    const change = (event) => {
      setHash(location.hash.slice(1));
      setMenu(false);
      if (
        [event.oldURL, event.newURL].every((url) =>
          /^#applications(?:\/|$)/.test(new URL(url).hash),
        )
      )
        return;
      window.scrollTo(0, 0);
      main.current?.focus();
    };
    addEventListener("hashchange", change);
    return () => removeEventListener("hashchange", change);
  }, []);
  const [section] = hash.split(/[/?]/, 1),
    id = Object.hasOwn(pages, section) ? section : "map",
    page = pages[id];
  useEffect(() => {
    document.title = page.title + " · Platform Atlas";
  }, [page]);
  return (
    <>
      <header className="mobile">
        <button
          aria-label="Toggle navigation"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <Icon id={menu ? "close" : "menu"} />
        </button>
        Platform Atlas
      </header>
      <aside className={"sidebar " + (menu ? "open" : "")}>
        <a className="brand" href="#map" onClick={() => setMenu(false)}>
          <b>
            <Icon id="layers" size={24} />
          </b>
          Platform Atlas
        </a>
        <div className="sidebody">
          {groups.map(([label, ids]) => (
            <nav aria-label={label} key={label}>
              <span className="eyebrow">{label}</span>
              {ids.map((key) => (
                <a
                  key={key}
                  className={id === key ? "current" : ""}
                  aria-current={key === id ? "page" : undefined}
                  href={"#" + key}
                  onClick={() => setMenu(false)}
                >
                  <Icon id={pages[key].icon} />
                  {pages[key].title}
                </a>
              ))}
            </nav>
          ))}
        </div>
        <div className="sideend">
          <Icon id="book" />
          Engineering handbook
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div>
            <Icon id="book" size={16} /> Handbook <i>/</i> <b>{page.title}</b>
          </div>
          <a href="https://github.com/Himanshu-Koshti-lab/platform-docs">
            <Icon id="branch" size={14} />
            platform-docs
          </a>
        </header>
        <main tabIndex="-1" ref={main}>
          <div className="overline">
            <span />
            {page.group}
          </div>
          <h1>{page.title}</h1>
          {id === "map" ? (
            <MapPage />
          ) : id === "applications" ? (
            <Applications selected={hash.split("/")[1]} />
          ) : id === "sources" ? (
            <React.Suspense fallback={<p>Opening source library…</p>}>
              <Library
                location={hash.slice("sources".length).replace(/^\//, "")}
              />
            </React.Suspense>
          ) : (
            <Workflow
              key={id}
              id={id}
              data={page}
              number={hash.split("/")[1]}
            />
          )}
        </main>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
