# Platform Atlas

A local Vite and React handbook for the architecture and application lifecycle in platform-docs. The map and workflow views run without the platform services. The Source library bundles original Markdown from the adjacent docs directory at build time.

From the platform-docs repository root, use Node 20.19+ on the 20.x line, or Node 22.12+.

```sh
cd atlas
npm ci
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5180).

```sh
npm run build
npm run preview
```

The static build is in dist/. Preview normally serves http://localhost:4180. Hash links support direct navigation to workflows and their source files.

## Using the handbook

Select a component in the map to see its dependencies and jump to a related procedure. The runtime walkthrough follows an order from database provisioning through an Express request and its monitoring signals. Local setup walks through the four platform repositories in startup order.

Each lifecycle step includes actions, a verification check and links to the files behind it. Onboarding offers Spring Boot and Node.js configurations and three database paths. Expand a configuration filename to inspect the example from this checkout. Step links such as `/#onboard/4` and `/#deploy/5` can be bookmarked or shared.

The source library renders and searches the repository guides and example files. Its snippets, shell commands and health checks are reference material. The handbook does not execute them or connect to live platform services.
