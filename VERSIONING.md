# Versioning and releases

Cascade uses [semantic versioning](https://semver.org/spec/v2.0.0.html). The version is the
`version` field of `apps/web/package.json`. The app shows it and records it in every saved
document.

| Change | Bump | Example |
|---|---|---|
| Breaks something that worked: a saved document or plan package an older version wrote no longer opens or reads the same, or a documented feature is removed | MAJOR | 1.4.2 → 2.0.0 |
| Adds a feature and breaks nothing | MINOR | 1.4.2 → 1.5.0 |
| Fixes a bug or a security issue only | PATCH | 1.4.2 → 1.4.3 |

From 1.0.0, every later 1.x version opens projects, backups and share links made by 1.0.0 or later. Plan
package file names and references keep their meaning.

## Making a release

1. In the pull request that finishes the change, bump the version:
   `npm version <major|minor|patch> --no-git-tag-version` in `apps/web`.
2. Merge it, then run the `ci-cd` workflow on `main` and approve the `production` deploy.

The workflow reads the version itself. Before the deploy it refuses a version that is not higher
than the latest `v*` tag. After a successful deploy it tags the commit `v<version>` and creates a
GitHub release with notes generated from the merged pull requests. Running the workflow again on
an already released commit redeploys without a new release.
