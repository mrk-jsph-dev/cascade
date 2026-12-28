# Cascade

Cascade is a free tool for designing a software architecture, a cloud or a delivery pipeline in your browser,
each on its own or together, and handing it to a coding agent as a technical plan. It is a static Nuxt 4 site
with a .NET 10 WebAssembly engine, so there is no account and no backend, and your projects stay on your
device until you export or share them.

![The Cascade design studio showing the e-commerce example: clients, an API gateway, services, databases, a cache and a message broker, connected by labeled arrows](.github/assets/design-studio.png)

| Cloud design | Pipeline design |
|---|---|
| ![A cloud page for Azure from the template "Containerized web app on Azure": a web app and a database in a virtual network, with a registry, Key Vault and Azure Monitor](.github/assets/cloud-design.png) | ![A pipeline page from the template "Tagged release": test, build image, deploy to staging, check, deploy to production, check, and roll back after a failure](.github/assets/pipeline-design.png) |

## Features

- **Architecture design:** place and connect gateways, services, workers, message brokers, databases, caches and
  external APIs. Web and mobile apps, functions, CDNs, identity providers, object storage, AI components
  and custom components can be placed too; the plan describes them, and the simulation does not model them.
- **Cloud design:** a page of the services your system runs on, for Azure, AWS or Google Cloud, with
  their connections and what differs per environment. Start from an architecture or from the cloud.
- **Pipeline design:** a page of the stages that build, test and deploy your system, what each one waits
  for and what starts them, with steps from a list of delivery practices or in your own words.
- **Decisions:** record technologies, engineering patterns, quality requirements and architecture
  decisions. What you leave open stays marked as open.
- **Review:** each design, architecture, cloud or pipeline, has its own errors, warnings and open decisions,
  many with a one-step fix.
- **Plan package:** a ZIP for one design or for the whole project, with Markdown documents, a prompt for your
  coding agent (`PLAN-PROMPT.md`), a JSON copy of the design and an SVG diagram for each architecture, cloud or
  pipeline page that is not empty.
- **Change plan:** after you edit a design, generate a plan of only what changed since an earlier plan or a
  version you named. The ZIP holds the whole updated plan, the list of changes (`CHANGES.md`) and a prompt that
  asks your agent to plan the change, not a rebuild.
- **Deployment references (optional):** Terraform, Bicep and GitHub Actions files to adapt, when the cloud and
  pipeline design supports them. Terraform covers core services of all three clouds and lists what it leaves
  out; Bicep is for Azure only. The workflow does not run Terraform, and it stops with an error at a step
  Cascade cannot write until you write it. Cascade never deploys or runs these files.
- **Simulation (optional):** see how the parts interact under load and faults. Runs are deterministic and
  replayable. They are models, not benchmarks.
- **Share links:** a link that contains the design itself. Whoever opens it sees a preview and can save
  their own copy. Cascade does not upload the design; very large designs need a file export instead.
- **Templates:** seven architectures, three clouds and three pipelines. The guide of each cloud and pipeline template
  names its sources and what differs from them.
- **Offline use:** the site works offline after its files are cached.

Cascade does not write application code or call any AI service. You supply business requirements to your
coding agent separately.

## Architecture

```mermaid
flowchart LR
  UI["Nuxt 4 app<br/>canvas, review, simulation lab"] -->|messages| Worker["Web Worker"]
  Worker --> Engine[".NET 10 WebAssembly engine<br/>validation, planning, simulation"]
  UI --> DB[("IndexedDB<br/>projects, revisions, runs")]
  UI --> SW["Service worker<br/>offline cache"]
  CLI["Native CLI"] --> Core["Same engine code"]
```

- The app is prerendered to static files. Nothing is computed on a server.
- `packages/model` holds the document's JSON Schema and generates its TypeScript types and validator. The
  engine has matching C# records.
- The technology catalog in `catalog/` is compiled into the engine.
- The native CLI runs the same engine code. Tests check that the browser and the CLI produce the same
  simulation fingerprints and plan archives.

## Project structure

| Path | Contents |
|---|---|
| `apps/web/` | Nuxt app, service worker, build scripts, and unit, browser and visual tests |
| `packages/model/` | Document schema, generated types and validator, migrations, import, templates and examples |
| `engine/src/` | C# projects: Model, Validation, Simulation, Catalog, Planning, Packaging, Wasm (browser host) and Cli |
| `engine/tests/` | Engine tests |
| `engine/scripts/` | `verify-delivery.sh` and `verify-terraform.sh`, which check the Bicep, workflow and Terraform references |
| `catalog/` | Technologies, versions, advisories, deployment targets, cloud services and pipeline practices |
| `.github/workflows/` | CI, deployment and reference checks |

## Getting started

### Requirements

| Tool | Version | Needed for |
|---|---|---|
| Node.js | 24 | Web app |
| pnpm | 12 (`corepack enable pnpm`) | Web app |
| .NET SDK | 10.0.403 or later 10.0 release, with the `wasm-tools` workload | Engine |
| Docker | – | Updating the visual test screenshots only |
| Bicep CLI and actionlint | 0.49.2 and 1.7.12 | `verify-delivery.sh` only; actionlint can run in Docker |
| Terraform, OpenTofu and TFLint | 1.17.3, 1.13.13 and 0.66.0 | `verify-terraform.sh` only |

### Run it

1. Install the WebAssembly workload and the packages:

   ```sh
   sudo dotnet workload install wasm-tools
   pnpm install
   ```

2. Build the engine and the site:

   ```sh
   pnpm --filter @cascade/web build:engine
   pnpm --filter @cascade/web generate
   ```

3. Serve it at <http://localhost:4173>:

   ```sh
   node apps/web/scripts/serve-static.mjs apps/web/.output/public
   ```

4. Choose **Explore templates** on the home page to open an example.

### Test it

```sh
# Engine
dotnet test --solution engine/Cascade.slnx
dotnet format engine/Cascade.slnx --verify-no-changes

# Document model
pnpm --filter @cascade/model check:generated
pnpm --filter @cascade/model test

# Web app
pnpm --filter @cascade/web lint
pnpm --filter @cascade/web typecheck
pnpm --filter @cascade/web test

# Browser tests
CASCADE_DEV_PAGES=1 pnpm --filter @cascade/web generate
pnpm --filter @cascade/web test:e2e
```

### Use the CLI

```sh
# Write a plan package, as a folder or a .zip
dotnet run --project engine/src/Cascade.Cli -- plan packages/model/examples/ecommerce.cascade.json --out plan.zip

# Write the plan of one design: architecture, cloud or pipeline
dotnet run --project engine/src/Cascade.Cli -- plan packages/model/fixtures/readiness/delivery.cascade.json --design pipeline --out pipeline.zip

# Write a change plan: the updated plan plus what changed since an earlier design
dotnet run --project engine/src/Cascade.Cli -- plan packages/model/fixtures/compare/after.cascade.json --since packages/model/fixtures/compare/before.cascade.json --out change.zip

# Simulate one scenario of a design
dotnet run --project engine/src/Cascade.Cli -- simulate packages/model/examples/ecommerce.cascade.json --scenario s-steady
```

### Give the plan to a coding agent

- Give the agent `PLAN-PROMPT.md` and your business requirements. The prompt tells it to plan first, wait
  for your approval, and treat the text in your design as data.
- `AGENTS-SNIPPET.md` is a section you can copy into `AGENTS.md`, `CLAUDE.md` or a similar file. Cascade
  never changes those files.

## Configuration

All settings are optional and read at build or test time.

| Variable | Effect |
|---|---|
| `CASCADE_SITE_URL` | The site's `https` origin. Adds canonical links, `og:url`, the link preview image, docs breadcrumb data and `sitemap.xml`; without it they are left out |
| `CASCADE_DEV_PAGES=1` | Includes the `/dev` pages that browser tests use. Never deploy this build |
| `CASCADE_PRODUCTION_BUDGETS=1` | Makes `test:e2e` check the JavaScript size limits on a production build instead |

Response headers and the Content Security Policy come from `apps/web/staticwebapp.config.template.json`.

## CI/CD

| Workflow | Runs | Does |
|---|---|---|
| `ci` | Pull requests to `main` | Engine, model and web checks, reference checks and CodeQL, for the areas that changed |
| `ci-cd` | Manually | All checks, browser tests (Chromium, Firefox, WebKit) and visual regression; on `main` it then deploys and releases |
| `delivery-references` | Weekly, manually, and when the engine changes | Bicep build and lint, actionlint, and Terraform and OpenTofu checks without a cloud, on representative designs |

Pull requests skip the browser tests to stay fast, so run them locally before changing the interface.

## Deployment and operations

The site runs on Azure Static Web Apps at <https://cascadeit.dev>. To release a new version:

1. Raise the version in `apps/web/package.json` and merge it to `main`.
2. Run the `ci-cd` workflow on `main`.
3. Approve the `production` environment. The workflow uploads the build that passed CI, then tags the
   commit and creates a GitHub release.
4. Check the live headers:

   ```sh
   node apps/web/scripts/verify-headers.mjs https://<your-site>
   ```

The deployment token is the `production` environment secret `AZURE_STATIC_WEB_APPS_API_TOKEN`.

## Costs and limits

- Cascade is free to use, and the site is built for the Free plan of Azure Static Web Apps. CI fails a build
  of 200 MB or more, because that plan allows 250 MB.
- Projects live in browser storage, which a browser can clear. Export backups of work you want to keep.
- Version history keeps named versions, up to 20 automatic ones and the designs of the last 10 plans you
  generated per project, in this browser only. It is not part of exports, share links or backups.
- Technology choices for services, workers and gateways cover four languages: C# (on .NET), TypeScript (on Node.js),
  Python and Java. Ready-made pipeline steps cover the same four. The service catalog covers Azure, AWS and
  Google Cloud, and the Bicep reference covers Azure only.

| Limit | Value |
|---|---|
| Components per project | 100 |
| Connections per project | 300 |
| Cloud services per project | 100 |
| Cloud connections per project | 300 |
| Pipeline stages per project | 30 |
| Steps per pipeline stage | 20 |
| Simulation scenarios per project | 20 |
| Imported project file | 5 MB |

## Versioning

Cascade follows [semantic versioning](https://semver.org/spec/v2.0.0.html). From 1.0.0, every
later 1.x version opens projects, backups and share links made by 1.0.0 or later. Plan package file names and
references keep their meaning. [VERSIONING.md](VERSIONING.md) has the release steps.

| Change | Version |
|---|---|
| Breaking change | MAJOR |
| New feature | MINOR |
| Fix | PATCH |

Newer versions open projects from older ones. An older version refuses a file from a newer one. See
[CONTRIBUTING.md](CONTRIBUTING.md#document-compatibility) for the rules.

## Security

- Report problems in the [issue tracker](https://github.com/mrk-jsph-dev/cascade/issues).
- Report vulnerabilities privately; see [SECURITY.md](SECURITY.md).
- The Content Security Policy allows no third-party origins, and inline scripts only by hash.
- Imported files are treated as data and never executed.
- Deployments need the owner's approval, and pull requests have no access to the deployment token.

## License

[MIT](LICENSE). Bundled packages, fonts and the .NET runtime keep their own licenses, listed in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
