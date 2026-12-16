# Docs

## Start here

| | |
|---|---|
| [setup/linux.md](setup/linux.md) · [setup/mac.md](setup/mac.md) · [setup/windows.md](setup/windows.md) | New machine: what to install by hand, the kind cluster, PGaaS, and running any app on its own |
| [app-integration-flow.md](app-integration-flow.md) | Charts: what your app gets, onboarding order, runtime flow, and where each step is written |
| [architecture.md](architecture.md) | What each platform does for your app, the port map, Docker vs host |
| [getting-started.md](getting-started.md) | Clone and start the four platforms, in order |
| [troubleshooting.md](troubleshooting.md) | App-level problems, and links to each platform's |

## Onboard your project (all four platforms, end to end)

| | |
|---|---|
| [onboarding/springboot.md](onboarding/springboot.md) | Spring Boot project |
| [onboarding/node.md](onboarding/node.md) | Node.js (Express) project |
| [onboarding/checklist.md](onboarding/checklist.md) | Checklist to copy into your ticket or PR |

## Per platform

Each folder has the guide (`README.md`), how to start the platform (`setup.md`) and its `troubleshooting.md`.

| Platform | Guide | Setup | Troubleshooting | More |
|---|---|---|---|---|
| vault-manager: secrets | [vault/](vault/README.md) | [setup](vault/setup.md) | [troubleshooting](vault/troubleshooting.md) | [team onboarding](vault/onboarding.md) |
| monitoring-infrastructure: metrics, logs, dashboards | [monitoring/](monitoring/README.md) | [setup](monitoring/setup.md) | [troubleshooting](monitoring/troubleshooting.md) | [queries](monitoring/queries.md) |
| PGaas: database console and databases for apps | [pgaas/](pgaas/README.md) | [setup](pgaas/setup.md) | [troubleshooting](pgaas/troubleshooting.md) | [registry + pgaas-agent](pgaas/README.md#4-get-a-database-from-the-registry-kubernetes), [7-step walkthrough](pgaas/onboarding-walkthrough.md) |
| RPaaS: releases and RFCs | [rpaas/](rpaas/README.md) | [setup](rpaas/setup.md) | [troubleshooting](rpaas/troubleshooting.md) | |

The code these guides use is in [`../code`](../code/README.md).
