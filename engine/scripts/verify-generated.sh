#!/usr/bin/env bash
# Verifies one generated project end to end, as the generated-projects workflow does:
#   generate → practices scan → build (warnings as errors) → tests → EF model check →
#   vulnerable/deprecated packages → compose config → hadolint → actionlint →
#   docker compose up → smoke tests → docker compose down.
#
#   engine/scripts/verify-generated.sh <example> <profile> <work-dir>
#
# <example> is a file name under packages/model/examples without .cascade.json, <profile> a
# tested profile id from catalog/catalog.json. Exits non-zero on the first failing step.
set -euo pipefail

example=$1
profile=$2
work=$3
repo=$(cd "$(dirname "$0")/../.." && pwd)
cli=(dotnet run --project "$repo/engine/src/Cascade.Cli" -c Release --no-build --)

step() { printf '\n== %s\n' "$*"; }

rm -rf "$work"
mkdir -p "$work"

step "generate $example ($profile)"
"${cli[@]}" generate "$repo/packages/model/examples/$example.cascade.json" --profile "$profile" --out "$work"
project=$(find "$work" -mindepth 1 -maxdepth 1 -type d | head -n 1)
cd "$project"

step "practices baseline"
"${cli[@]}" scan-practices "$project"

step "build"
dotnet tool restore
dotnet build -c Release

step "test"
dotnet test --no-build -c Release

if [ -f .config/dotnet-tools.json ]; then
  step "EF Core migrations match the model"
  for context in $(grep -l "IDesignTimeDbContextFactory" src/*/Data/*DbContext.cs); do
    component=$(echo "$context" | cut -d/ -f2)
    dotnet ef migrations has-pending-model-changes --project "src/$component" --context "$(basename "$context" .cs)" --no-build --configuration Release
  done
fi

step "vulnerable and deprecated packages"
dotnet list package --vulnerable --include-transitive | tee vulnerable.txt
if grep -q "has the following vulnerable packages" vulnerable.txt; then exit 1; fi
dotnet list package --deprecated | tee deprecated.txt
if grep -q "has the following deprecated packages" deprecated.txt; then exit 1; fi
rm vulnerable.txt deprecated.txt

step "compose file"
cp .env.example .env
docker compose config --quiet

step "hadolint"
# The pinned container image when hadolint is not installed, so every runner lints the same way.
while IFS= read -r -d '' dockerfile; do
  if command -v hadolint > /dev/null; then
    hadolint "$dockerfile"
  else
    docker run --rm -i hadolint/hadolint:v2.16.1 < "$dockerfile"
  fi
done < <(find src -name Dockerfile -print0)

if [ -d .github/workflows ]; then
  step "actionlint"
  if command -v actionlint > /dev/null; then
    actionlint .github/workflows/*.yml
  else
    docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:1.7.12 .github/workflows/*.yml
  fi
fi

step "start the stack"
cleanup() { docker compose down --volumes --remove-orphans > /dev/null 2>&1 || true; }
trap cleanup EXIT
if ! docker compose up --build --wait --wait-timeout 600 > compose-up.log 2>&1; then
  tail -n 80 compose-up.log
  docker compose ps
  docker compose logs --no-color --tail 80
  exit 1
fi

step "smoke tests"
if ! SMOKE_TESTS=1 dotnet test --project tests/Smoke.Tests --no-build -c Release; then
  docker compose logs --no-color --tail 120
  exit 1
fi

step "verified $example ($profile)"
