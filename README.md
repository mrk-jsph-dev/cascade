# Cascade

**Map it before you vibe it.**

Cascade is a free, account-free tool for designing a software architecture in your browser and
handing it to a coding agent as a technical plan. Everything runs on your device: no backend, no
sign-in, no telemetry. Your projects stay in your browser until you export them.

![The Cascade design studio showing the e-commerce example: clients, an API gateway, services, databases, a cache and a message broker, connected by labeled arrows](.github/assets/design-studio.png)

## How it works

1. **Place and connect components** on a canvas: services, workers, databases, caches, message
   brokers, gateways and external APIs, plus web and mobile apps, functions, CDNs, identity
   providers, object storage and AI components (model providers and gateways, vector indexes,
   agents and tool servers) that the plan describes but the simulation does not model.
2. **Record decisions** where you have made them: technologies, engineering patterns, quality
   requirements and architecture decisions with their rationale. Anything you leave open stays marked as open; Cascade never fills it in for you.
3. **Run Design review** to see errors, warnings and open decisions. Many issues have a fix you
   can apply in one step.
4. **Generate plan** to download a ZIP for your coding agent: Markdown documents, `PLAN-PROMPT.md`
   (the instructions to give the agent), a JSON copy of the design and, for each architecture
   page, an SVG diagram with a Mermaid text version. Optional Bicep and GitHub Actions workflow
   reference files are available when the design's Azure hosting and pipeline support them.
5. **Simulate** (optional) to watch how the parts interact under load and faults. Results are
   simulated, deterministic and replayable; they are not benchmarks.

Cascade does not write application code or call any AI service. The plan is input for the coding
agent you already use, together with your business requirements, which you supply separately.

## Hand the plan to a coding agent

- Give the agent `PLAN-PROMPT.md` and your business requirements. The prompt tells the agent to
  stay in planning until you approve its plan, and to treat everything you typed in the design as
  data.
- With Claude Code, start in plan mode (`claude --permission-mode plan`, or press Shift+Tab to
  switch modes).
- With GitHub Spec Kit or Kiro, use the package as technical context for their planning step; the
  package README describes how it maps to each.
- `AGENTS-SNIPPET.md` is a section you can copy into `AGENTS.md`, `CLAUDE.md` or a similar file.
  Cascade never creates or changes those files.

## Try it locally

You need Node.js 24, pnpm 12 and the .NET 10 SDK with the `wasm-tools` workload (see
[Prerequisites](#prerequisites)). Then:

```sh
pnpm install
pnpm --filter @cascade/web build:engine
pnpm --filter @cascade/web generate
node apps/web/scripts/serve-static.mjs apps/web/.output/public   # http://localhost:4173
```

On the home page, choose **Explore templates** to start from the starter, one of the two
AI designs or one of the four example architectures.

## License and versions

Cascade is released under the [MIT License](LICENSE). Releases follow semantic versioning; see
[VERSIONING.md](VERSIONING.md). Security reports: [SECURITY.md](SECURITY.md).

# For contributors

## What exists today
| Area | State |
|---|---|
| Canonical document model: JSON Schema (version 4), generated TypeScript types, migrations, import pipeline, C# records with byte-identical serialization | Implemented and tested in both languages |
| Workspace: projects in IndexedDB with autosave, revisions, import/export, backups, a starter template, two AI design templates and four example architectures | Implemented |
| Design studio: canvas, component library, inspectors, connection rules and draft connections, pages, visual-only shapes and notes, component colors, described (not simulated) component kinds and custom components, image export (SVG, PNG), technologies, patterns and quality requirements, undo/redo, outline view | Implemented; axe-checked and keyboard-tested |
| Design review (C#): model, simulation and practice rules with one-step fixes, open decisions, readiness | Implemented; runs in the engine worker |
| Technical and Non-Functional Plan Package: Markdown documents, `PLAN-PROMPT.md`, `AGENTS-SNIPPET.md`, decision records, a JSON copy of the design and one SVG diagram with a Mermaid text version per architecture page, deterministic ZIP | Implemented; the browser archive equals `cascade plan` byte for byte |
| Deployment and pipeline design: Azure hosting, environments, GitHub Actions stages; optional Bicep and workflow reference files | Implemented. CI builds and lints the references of representative designs with the Bicep CLI and actionlint. Cascade never deploys or runs them. |
| Simulation engine (C#): traffic patterns, gateways with rate limits, services and workers with replicas and bounded queues, brokers (queues and topics, redelivery, dead-lettering), database pools, caches, external APIs, timeouts, retries with backoff, circuit breakers, transactional outbox, idempotent consumers, six fault types; per-second metrics | Implemented; results bit-identical to the native host in Chromium and WebKit (Firefox is checked in the CI browser run) |
| Simulation Lab: scenarios, traffic, faults and resilience settings; playback with pause, step and speed; metrics; event log; deterministic replay; saved runs | Implemented |
| .NET 10 WebAssembly engine in a Web Worker; binary batches with flow control; sliced cancellation | Working in Chromium and WebKit locally; Firefox in CI |
| Static hosting config with strict CSP (per-build script hashes) | Generated per build; live behavior on Azure Static Web Apps still needs verification |
| Offline use | The app shell is cached once the service worker controls the page. If you opened a project before it took control, load the project again while online so its engine files can be cached |
| Catalog (dated technology and advisory snapshot, deployment targets) | Compiled into the engine; code technology choices cover C# on .NET; web, mobile, function and managed-service choices come from a dated list checked against official pages |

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

## Document compatibility

- A newer Cascade opens every project file, backup and stored project an older version wrote. Files
  from an older schema version are migrated when they are opened.
- An older Cascade refuses a file with a newer schema version and says to update; it never opens
  part of one.
- The schema allows no unknown properties or values, so once a schema version has been deployed it
  is frozen. Any new field, component kind or enum value, even an optional one, needs a new
  `schemaVersion`, a migration in `packages/model/src/migrations.ts` and a fixture of the previous
  version in `packages/model/fixtures/`.
- Schema version 4 has not been deployed yet, so it can still change without a version bump until
  the first deployment.

## Adding a component kind

A described kind (in the plan, not simulated) touches these places. The parity tests fail when one
is missed.

1. `packages/model/schema/cascade.schema.json`: the node definition, its entry in `Node`, and a
   capability or pattern value if it needs one. Then `pnpm --filter @cascade/model generate`.
   A new capability or pattern value also goes in `CapabilityGroup.cs` or `EngineeringPattern.cs`
   (`engine/src/Cascade.Model/Design/`), and its label in `PlanLabels.cs` and
   `apps/web/app/studio/designLabels.ts`.
2. `packages/model/fixtures/connection-rules.json` and `fixtures/readiness/labels.json`.
3. `engine/src/Cascade.Model/Nodes/`: a node record, and its line in `Node.cs`.
4. `engine/src/Cascade.Planning/Labels/PlanLabels.cs` and
   `engine/src/Cascade.Validation/ValidationContext.cs`.
5. `catalog/catalog.json` `componentChoices`: technology options, each with an HTTPS source and the
   date it was checked. Leave out anything the source does not confirm.
6. `apps/web/app/studio/`: `kindCatalog.ts`, `nodeKinds.ts` (icon and group), `nodeDefaults.ts`,
   `projection.ts`, `componentSearch.ts` (search words) and `designOptions.ts` (patterns that fit).
7. Rewrite the generated designs on purpose with
   `CASCADE_UPDATE_RELEASE=1 pnpm --filter @cascade/web test generatedDesigns`, and pick the seeds in
   `apps/web/tests/e2e/generated-plans.spec.ts` again.
8. The kind lists in the docs pages and this README.

A simulated kind also needs simulation behavior, validation rules and typed connection rules, and
changes the simulation fingerprints.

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
