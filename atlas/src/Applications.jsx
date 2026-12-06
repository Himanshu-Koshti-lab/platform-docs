import React from "react";
import vaultImage from "./assets/releases/vault-applications.png";
import databaseImage from "./assets/releases/pgaas-servers.png";
import releaseImage from "./assets/releases/rpaas-release.png";
import monitoringImage from "./assets/releases/monitoring-overview.png";

const applications = [
  {
    repo: "vault-manager",
    title: "Vault Manager",
    tag: "v1.6.0",
    date: "2026-12-05",
    purpose:
      "Store application secrets separately for DEV, QA and PROD. The Applications screen shows which environments have values configured for each service.",
    change:
      "In Kubernetes, pgaas-agent now obtains Vault Manager’s PostgreSQL database from PGaas. The deployment reads the database login from a Kubernetes Secret. The encryption master key stays in Vault Manager’s own Secret.",
    image: vaultImage,
    path: "docs/screenshots/02-applications.png",
    caption:
      "The Vault Manager application list shows secret counts for each environment.",
  },
  {
    repo: "PGaas",
    title: "PGaas",
    tag: "v0.14.1",
    date: "2026-12-05",
    purpose:
      "Inspect PostgreSQL health, sessions and database activity from the server dashboard. PGaas can also provision databases for applications registered in kind.",
    change:
      "The console now bundles JetBrains Mono and uses it throughout the interface, so developers see the same typography across machines.",
    image: databaseImage,
    path: "docs/servers.png",
    caption:
      "The PGaas server dashboard shows database inventory, connections, storage and PostgreSQL version.",
  },
  {
    repo: "RPaaS",
    title: "RPaaS",
    tag: "1.7.1",
    date: "2026-12-05",
    purpose:
      "Track each application release, collect DEV and QA evidence, and follow its production change request and approvals.",
    change:
      "This documentation release groups the release workflow, RFC approvals, configuration and operations into topic guides. The shorter README includes a quick start using the PGaas database.",
    image: releaseImage,
    path: "docs/screenshots/release-page.png",
    caption:
      "An RPaaS release page brings progress, evidence and change details together for one version.",
  },
  {
    repo: "monitoring-infrastructure",
    title: "Monitoring",
    tag: "v1.2.0",
    date: "2026-11-29",
    purpose:
      "Use Grafana to inspect metrics from Prometheus and logs collected by Alloy in Loki. The node overview shows resource usage on the monitored host.",
    change:
      "The monitoring.sh script starts, stops and restarts the stack, reports service health and prints the stack version. Startup waits for health checks to pass.",
    image: monitoringImage,
    path: "docs/images/grafana-node-overview.png",
    caption:
      "Grafana charts CPU, memory, root disk usage and network traffic on the node overview.",
  },
];

export default function Applications({ selected }) {
  const index = applications.findIndex((app) => app.repo === selected);
  const app = applications[Math.max(index, 0)];
  const repoUrl = "https://github.com/Himanshu-Koshti-lab/" + app.repo;
  function navigate(event, current) {
    const last = applications.length - 1;
    const next = {
      ArrowRight: (current + 1) % applications.length,
      ArrowLeft: (current + last) % applications.length,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = event.currentTarget.parentElement.children[next];
    target.focus();
    target.click();
  }
  return (
    <>
      <p className="intro">
        Explore the four platform services through their release notes and
        interface screenshots. Versions were checked on December 6, 2026.
      </p>
      <div
        className="app-tabs"
        role="tablist"
        aria-label="Platform applications"
      >
        {applications.map((item, i) => (
          <a
            key={item.repo}
            id={"tab-" + item.repo}
            role="tab"
            aria-selected={app === item}
            aria-controls="application-release"
            tabIndex={app === item ? 0 : -1}
            href={"#applications/" + item.repo}
            onKeyDown={(event) => navigate(event, i)}
          >
            {item.title}
          </a>
        ))}
      </div>
      <section
        className="inspector app-release"
        id="application-release"
        role="tabpanel"
        tabIndex={0}
        aria-labelledby={"tab-" + app.repo}
      >
        <div className="release-heading">
          <h2>{app.repo}</h2>
          <a className="chip" href={repoUrl + "/releases/tag/" + app.tag}>
            {app.tag}
          </a>
        </div>
        <p>{app.purpose}</p>
        <h3>In this release</h3>
        <p>{app.change}</p>
        <div className="release-links">
          <time dateTime={app.date}>
            {new Intl.DateTimeFormat("en", {
              dateStyle: "medium",
              timeZone: "UTC",
            }).format(new Date(app.date))}
          </time>
          <a href={repoUrl + "/releases/tag/" + app.tag}>Release notes</a>
          <a href={repoUrl}>Repository</a>
        </div>
        <figure>
          <figcaption>{app.caption}</figcaption>
          <a
            href={app.image}
            target="_blank"
            rel="noreferrer"
            aria-label={"Open full-size " + app.title + " screenshot"}
          >
            <img src={app.image} alt={app.caption} />
          </a>
          <a
            className="source"
            href={repoUrl + "/blob/" + app.tag + "/" + app.path}
          >
            Screenshot source at {app.tag}
          </a>
        </figure>
      </section>
    </>
  );
}
