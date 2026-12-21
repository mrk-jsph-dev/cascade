# Cascade

**Map it before you vibe it.**

Cascade is a free, account-free, local-first tool for designing a software architecture and
handing it to a coding agent. You place and connect components on a canvas, record the technical
decisions you have made and the ones still open, and generate a technical plan package that a
coding agent can plan from. An optional deterministic simulation shows how the parts interact
under load and failures. Everything runs in the browser: no backend, no sign-in, no telemetry.

> **Status:** design, Design review, the plan package, deployment and pipeline design, and
> simulation work in the browser. Cascade does not generate application source code: the coding
> agent writes it from the plan package and your business requirements.

## What exists today
| Area | State |
|---|---|
| Canonical document model: JSON Schema (version 4), generated TypeScript types, migrations, import pipeline, C# records with byte-identical serialization | Implemented and tested in both languages |
| Workspace: projects in IndexedDB with autosave, revisions, import/export, backups, a starter template and four example architectures | Implemented |
| Design studio: canvas, component library, inspectors, connection rules and draft connections, pages, visual-only shapes and notes, component colors, described (not simulated) component kinds and custom components, image export (SVG, PNG), technologies, patterns and quality requirements, undo/redo, outline view | Implemented; axe-checked and keyboard-tested |
| Design review (C#): model, simulation and practice rules with one-step fixes, open decisions, readiness | Implemented; runs in the engine worker |
| Technical and Non-Functional Plan Package: Markdown documents, `PLAN-PROMPT.md`, a JSON copy of the design and one SVG diagram per architecture page, deterministic ZIP | Implemented; the browser archive equals `cascade plan` byte for byte |
| Deployment and pipeline design: Azure hosting, environments, GitHub Actions stages; optional Bicep and workflow reference files | Implemented. CI builds and lints the references of representative designs with the Bicep CLI and actionlint. Cascade never deploys or runs them. |
| Simulation engine (C#): traffic patterns, gateways with rate limits, services and workers with replicas and bounded queues, brokers (queues and topics, redelivery, dead-lettering), database pools, caches, external APIs, timeouts, retries with backoff, circuit breakers, transactional outbox, idempotent consumers, six fault types; per-second metrics | Implemented; results bit-identical to the native host in Chromium and WebKit (Firefox is checked in the CI browser run) |
| Simulation Lab: scenarios, traffic, faults and resilience settings; playback with pause, step and speed; metrics; event log; deterministic replay; saved runs | Implemented |
| .NET 10 WebAssembly engine in a Web Worker; binary batches with flow control; sliced cancellation | Working in Chromium and WebKit locally; Firefox in CI |
| Static hosting config with strict CSP (per-build script hashes) | Generated per build; live behavior on Azure Static Web Apps still needs verification |
| Offline use | The app shell is cached once the service worker controls the page. If you opened a project before it took control, load the project again while online so its engine files can be cached |
| Catalog (dated technology and advisory snapshot, deployment targets) | Compiled into the engine; technology choices cover C# on .NET only |

## Repository layout
```
apps/web/           Nuxt 4 app (static). app/components, app/engine (worker), app/studio (document
                    commands), app/simulation (run buffer, playback), app/persistence (IndexedDB),
                    app/pages/dev (component gallery, shell preview, benchmarks: dev builds only)
packages/model/     Document schema, generated types, migrations, import, examples
engine/             .NET 10 solution (Cascade.slnx): Model, Validation, Simulation, Catalog, Planning,
                    Packaging, Wasm host, CLI, tests
engine/scripts/     verify-delivery.sh: render and check the Bicep and workflow references of representative designs
catalog/            catalog.json (technologies, versions, advisories), providers.json (deployment targets),
                    practices.json
```

## Prerequisites
- .NET SDK 10.0.403+ with the `wasm-tools` workload (`sudo dotnet workload install wasm-tools`)
- Node.js 24 and pnpm 12 (`corepack enable pnpm`)
- For `verify-delivery.sh`: Bicep CLI 0.49.2 and actionlint 1.7.12 (or Docker for actionlint)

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
dotnet run --project engine/src/Cascade.Cli -- plan packages/model/examples/ecommerce.cascade.json --out plan.zip [--include infrastructure,pipeline]
                                                      # write the plan package (directory or ZIP)
engine/scripts/verify-delivery.sh /tmp/delivery       # render and check the reference files (Bicep, actionlint)
```

## Principles (non-negotiable)
- Public and free; no authentication, hosted backend, cloud database, paid AI, or server-side computation.
- All data stays in the browser unless the user exports it.
- Every metric comes from simulation events and is labelled as simulated. Simulations are not benchmarks.
- Only capabilities that ship and are tested are described as supported. Everything else is shown as unavailable, with the reason.
- Production hosting target: Azure Static Web Apps (Free).
- The Cascade site deployment is manual from `main` after CI and production-environment approval. It deploys the prebuilt static artifact; Azure does not build the app or run a backend.
- Offline use depends on cached files and browser storage. Export backups before clearing browser data or moving to another browser.
