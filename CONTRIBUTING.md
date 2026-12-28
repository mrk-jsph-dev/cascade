# Contributing

Setup, commands and the project structure are in the [README](README.md). Changes reach `main` through
pull requests with passing checks. Report vulnerabilities privately; see [SECURITY.md](SECURITY.md).

## Principles

- Public and free: no authentication, hosted backend, cloud database, paid AI or server-side computation.
- All data stays in the browser unless the user exports it.
- Every metric comes from simulation events and is labelled as simulated. Simulations are not benchmarks.
- Only capabilities that ship and are tested are described as supported. Everything else is shown as
  unavailable, with the reason.

## Changing dependencies

The site build fails when a bundled npm package is missing from `THIRD-PARTY-NOTICES.md`. After a
dependency change, build once so the package inventory is current, then rewrite the file:

```sh
pnpm --filter @cascade/web generate   # reports what is missing
node apps/web/scripts/notices.mjs     # needs the .NET wasm-tools workload for the runtime's notices
```

## Document compatibility

- A newer Cascade opens every project file, backup and stored project an older version wrote. Files
  from an older schema version are migrated when they are opened.
- An older Cascade refuses a file with a newer schema version and says to update; it never opens
  part of one. From 1.5.1 it also says so for a stored project, and does not call it damaged.
- The schema allows no unknown properties or values, so once a schema version has been deployed it
  is frozen. Any new field, component kind or enum value, even an optional one, needs a new
  `schemaVersion`, a migration in `packages/model/src/migrations.ts` and a fixture of the previous
  version in `packages/model/fixtures/`.
- Schema version 5 was first deployed with Cascade 1.0.0 and is frozen. Version 6 was
  added in 1.1.0 and version 7 in 1.3.0.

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
8. The kind lists in the docs pages and the README.

A simulated kind also needs simulation behavior, validation rules and typed connection rules, and
changes the simulation fingerprints.
