# Cascade

**Design it visually. Break it virtually. Generate it for real.**

Cascade is a free, account-free, local-first IDE for distributed systems. Users design an
architecture on a canvas, run it through a deterministic simulation with failure injection,
and generate a runnable project from it. Everything runs in the browser: no backend, no
sign-in, no telemetry.

> **Status: design, simulation and .NET generation work.** Projects can be created, edited,
> validated, simulated and turned into a runnable .NET 10 solution with Docker Compose, all in the
> browser. Cloud deployment targets are not built yet.

## What exists today
| Area | State |
|---|---|
| Canonical document model: JSON Schema v1, generated TypeScript types, migrations, import pipeline, C# records with byte-identical serialization | Implemented and tested in both languages |
| Workspace: projects in IndexedDB with autosave, revisions, import/export, templates from four curated examples | Implemented |
| Design studio: canvas, palette, inspectors, connection rules, undo/redo, outline view | Implemented; axe-clean, keyboard-tested |
| Architecture validation (C#): model, simulation, generation and practice rules with fixes | Implemented; runs in the engine worker |
| Simulation engine (C#): traffic patterns, gateways with rate limits, services and workers with replicas and bounded queues, brokers (queues and topics, redelivery, dead-lettering), database pools, caches, external APIs, timeouts, retries with backoff, circuit breakers, transactional outbox, idempotent consumers, six fault types; per-second metrics | Implemented; results bit-identical to the native host in Chromium and WebKit (Firefox is checked in the CI browser run) |
| Simulation Lab: scenario, traffic, chaos and resilience settings; graph with live status and traffic-driven flow; playback with pause, step and speed; timeline; throughput, latency and worker metrics; event log; deterministic replay; saved runs | Implemented |
| .NET 10 WebAssembly engine in a Web Worker; binary batches with flow control; sliced cancellation | Working in Chromium, Firefox and WebKit |
| Static hosting config with strict CSP (per-build script hashes) | Generated per build; Azure Free resource provisioned, live behavior still needs verification |
| Offline use | The app shell is cached once the service worker controls the page. If you opened a project before it took control, load the project again while online so its engine files can be cached |
| Dependency catalog (dated package, image and advisory snapshot), tested profiles, practices baseline | Implemented; compiled into the engine |
| Compatibility checks: tested combinations, versions and advisories, dependency ranges, central package management, licenses, with fixes | Implemented |
| .NET generation: solution with central package management, one ASP.NET Core project per gateway/service/worker, YARP gateway, typed HTTP clients with resilience pipelines, RabbitMQ quorum queues with dead-lettering, transactional outbox and inbox, EF Core (migrations) or Dapper (SQL scripts) on PostgreSQL or SQL Server, health checks, OpenTelemetry, chiseled images, Compose stack, CI workflow, xUnit v3 contract and smoke tests | Implemented; byte-identical archives in the browser and the CLI; every example on every tested profile is built, run and smoke-tested in CI |
| Generate views: Scaffold, Dependencies, Compatibility, Code Blueprint (Monaco, loaded on demand), Export (ZIP and architecture JSON) | Implemented |
| Cloud deployment targets for generated architectures (Azure/AWS/GCP) | **Roadmap** |

## Repository layout
```
apps/web/           Nuxt 4 app (static). app/components, app/engine (worker), app/studio (document
                    commands), app/simulation (run buffer, playback), app/persistence (IndexedDB),
                    app/pages/dev (component gallery, shell preview, benchmarks: dev builds only)
packages/model/     Document schema, generated types, migrations, import, examples
engine/             .NET 10 solution (Cascade.slnx): Model, Validation, Simulation, Catalog, Generation, Wasm host, CLI, tests
engine/scripts/     verify-generated.sh: generate, build, test, lint, run and smoke-test one example on one profile
catalog/            catalog.json (packages, options, tested profiles, images), providers.json (deployment targets),
                    practices.json (Modern Practices Baseline with machine-checked patterns)
```

## Prerequisites
- .NET SDK 10.0.403+ with the `wasm-tools` workload (`sudo dotnet workload install wasm-tools`)
- Node.js 24 and pnpm 12 (`corepack enable pnpm`)
- Docker (Compose v2+) for verifying generated projects locally (CI also verifies them)

## Common commands
```sh
pnpm install
dotnet test --solution engine/Cascade.slnx            # engine unit tests
pnpm --filter @cascade/web build:engine               # publish WASM engine into apps/web/public/_framework
dotnet format engine/Cascade.slnx --verify-no-changes  # C# formatting and code style
pnpm --filter @cascade/web lint                       # ESLint
pnpm --filter @cascade/web typecheck                  # vue-tsc
pnpm --filter @cascade/web test                       # Vitest unit tests
pnpm --filter @cascade/web generate                   # production static site + staticwebapp.config.json
CASCADE_DEV_PAGES=1 pnpm --filter @cascade/web generate && \
  pnpm --filter @cascade/web test:e2e                 # browser tests: a11y, keyboard, benchmarks
pnpm --filter @cascade/web test:visual:update         # regenerate screenshot baselines (Docker, Linux image)
dotnet run --project engine/src/Cascade.Cli -- bench-sim --seed 42   # native reference run (kernel benchmark)
dotnet run --project engine/src/Cascade.Cli -- simulate packages/model/examples/ecommerce.cascade.json --scenario s-steady
                                                      # native reference run of a document's scenario
dotnet run --project engine/src/Cascade.Cli -- generate packages/model/examples/ecommerce.cascade.json --out out.zip [--profile recommended]
                                                      # generate a solution (directory or ZIP)
dotnet run --project engine/src/Cascade.Cli -- scan-practices <generated-dir>   # check output against the practices baseline
engine/scripts/verify-generated.sh ecommerce recommended /tmp/verify          # full check of one generated project (Docker)
```

## Principles (non-negotiable)
- Public and free; no authentication, hosted backend, cloud database, paid AI, or server-side computation.
- All data stays in the browser unless the user exports it.
- Every metric comes from simulation events and is labelled as simulated. Simulations are not benchmarks.
- Only CI-verified generation profiles are advertised as supported. Everything else is shown as roadmap.
- Production hosting target: Azure Static Web Apps (Free); the production deployment is still pending.
- The Cascade site deployment is manual from `main` after CI and production-environment approval. It deploys the prebuilt static artifact; Azure does not build the app or run a backend.
- Offline use depends on cached files and browser storage. Export backups before clearing browser data or moving to another browser.
