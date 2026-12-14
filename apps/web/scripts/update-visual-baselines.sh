#!/usr/bin/env bash
# Regenerates the screenshot baselines in tests/visual/__screenshots__ inside the official
# Playwright Linux image, the same environment CI compares them in. Requires Docker (or Colima)
# and a dev build: CASCADE_DEV_PAGES=1 pnpm --filter @cascade/web generate
#
# The repository root is mounted so pnpm's relative node_modules symlinks resolve; only the
# platform-independent @playwright/test JavaScript is used, with the browsers baked into the image.
set -euo pipefail
repo_root="$(cd "$(dirname "$0")/../../.." && pwd)"
version="$(node -p "require('$repo_root/apps/web/package.json').devDependencies['@playwright/test']")"

docker run --rm --ipc=host \
  -v "$repo_root:/work" -w /work/apps/web \
  -e VISUAL=1 -e CI=1 \
  "mcr.microsoft.com/playwright:v${version}-noble" \
  node node_modules/@playwright/test/cli.js test --update-snapshots "$@"
