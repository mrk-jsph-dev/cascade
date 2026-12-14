# Cascade

**Design it visually. Break it virtually. Generate it for real.**

Cascade is a free, account-free, local-first IDE for distributed systems. Users design an
architecture on a canvas, run it through a deterministic simulation with failure injection,
and generate a runnable project from it. Everything runs in the browser: no backend, no
sign-in, no telemetry.

> **Status: foundations.** The engine runtime, determinism guarantees and hosting setup are in
> place and benchmarked; the user-facing studio is not built yet.

## What exists today
| Area | State |
|---|---|
| Simulation kernel (C#): future-event list with stable tie-break, PCG32 per-entity streams, deterministic `log`, columnar event log with fingerprint | Implemented and unit-tested |
| Benchmark pipeline model (traffic → service → broker → consumer with ack/nack/DLQ) | Implemented; used for performance and determinism tests |
| .NET 10 WebAssembly engine in a Web Worker; binary event batches; sliced cancellation | Working in Chromium, Firefox and WebKit; results bit-identical to the native build |
| Deterministic ZIP packaging, path sanitization, Scriban templating | Implemented and unit-tested |
| Static hosting config with strict CSP (per-build script hashes) | Generated per build; not yet verified on Azure |
| Design system: tokens (WCAG AA verified), restyled shadcn-vue primitives, studio shell (header, mode tabs, project bar, resizable/drawer panels), shortcuts, reduced motion | Implemented; axe-clean, keyboard-tested, visual baselines |
| Landing page | Prerendered; studio entry points disabled until the studio exists |
| Design studio canvas, simulation lab, generation UI, persistence | **Not started** |
| Cloud deployment targets (Azure/AWS/GCP) | **Roadmap** |

## Repository layout
```
apps/web/           Nuxt 4 app (static). app/components/{ui,common,shell,brand}, app/engine (worker),
                    app/pages/dev (component gallery, shell preview, benchmarks: dev builds only)
engine/             .NET 10 solution (Cascade.slnx): Simulation, Generation, Wasm host, CLI, tests
catalog/ examples/ packages/ verification/   (reserved for the model, catalog and generated-project checks)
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
dotnet run --project engine/src/Cascade.Cli -- bench-sim --seed 42   # native reference run
```

## Principles (non-negotiable)
- Public and free; no authentication, hosted backend, cloud database, paid AI, or server-side computation.
- All data stays in the browser unless the user exports it.
- Every metric comes from simulation events and is labelled as simulated. Simulations are not benchmarks.
- Only CI-verified generation profiles are advertised as supported. Everything else is shown as roadmap.
- Deployed as static files to Azure Static Web Apps (Free).
