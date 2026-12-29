#!/usr/bin/env bash
# Verifies the optional delivery references for representative designs, as the
# delivery-references workflow does:
#   plan --include infrastructure,pipeline → bicep build → bicep lint (strict rules) →
#   bicep build-params (placeholder values) → actionlint.
# The template covers Azure only, so the AWS and Google Cloud designs and the one that deploys nothing
# get the workflow check alone. A cloud template without a pipeline gets the Bicep checks alone.
#
#   engine/scripts/verify-delivery.sh <work-dir>
#
# Needs Bicep CLI 0.49.2 (BICEP, or bicep on PATH, or ~/.azure/bin/bicep) and actionlint 1.7.12
# (on PATH, or the pinned container image through Docker). No Azure credentials or network
# access to Azure are used, and nothing is deployed. Exits non-zero on the first failing step.
set -euo pipefail

work=$1
repo=$(cd "$(dirname "$0")/../.." && pwd)
cli=(dotnet run --project "$repo/engine/src/Cascade.Cli" -c Release --no-build --)
expected_bicep="0.49.2"
designs=(
  "$repo/packages/model/fixtures/readiness/delivery.cascade.json"
  "$repo/packages/model/fixtures/readiness/node-services.cascade.json"
  "$repo/packages/model/fixtures/readiness/python-services.cascade.json"
  "$repo/packages/model/fixtures/readiness/java-services.cascade.json"
  "$repo/packages/model/fixtures/readiness/shared-steps.cascade.json"
  "$repo/packages/model/fixtures/readiness/cloud-azure.cascade.json"
  "$repo/packages/model/fixtures/delivery/topics.cascade.json"
  "$repo/packages/model/fixtures/delivery/edge-names.cascade.json"
  "$repo/packages/model/fixtures/delivery/pipeline-azure.cascade.json"
  "$repo/packages/model/fixtures/delivery/pipeline-aws.cascade.json"
  "$repo/packages/model/fixtures/delivery/pipeline-gcp.cascade.json"
  "$repo/packages/model/fixtures/designs/web-app-azure.cascade.json"
  "$repo/packages/model/fixtures/designs/pull-request-checks.cascade.json"
  "$repo/packages/model/fixtures/designs/build-and-deploy-container.cascade.json"
  "$repo/packages/model/templates/tagged-release.cascade.json"
)

step() { printf '\n== %s\n' "$*"; }

bicep=${BICEP:-}
if [ -z "$bicep" ]; then
  if command -v bicep > /dev/null; then bicep=bicep; else bicep="$HOME/.azure/bin/bicep"; fi
fi
version=$("$bicep" --version | sed -E 's/.*version ([0-9.]+).*/\1/')
if [ "$version" != "$expected_bicep" ]; then
  echo "error: Bicep CLI $expected_bicep is required (found $version): the references are qualified against it." >&2
  exit 1
fi

rm -rf "$work"
mkdir -p "$work"

# Strict lint: the rules the qualification ran as errors.
config='{ "analyzers": { "core": { "enabled": true, "rules": {
  "use-recent-api-versions": { "level": "error", "maxAllowedAgeInDays": 730 },
  "no-hardcoded-location": { "level": "error" },
  "secure-parameter-default": { "level": "error" },
  "outputs-should-not-contain-secrets": { "level": "error" },
  "use-secure-value-for-secure-inputs": { "level": "error" } } } } }'

# A placeholder that satisfies each parameter's type and allowed values.
placeholder() {
  case $1 in
    *_PORT) echo 8080 ;;
    *_STORAGE_SIZE_GB) echo 32 ;;
    *_PREMIUM_CAPACITY) echo 1 ;;
    *_SKU_TIER) echo Burstable ;;
    *_SKU) echo Standard ;;
    NAME_PREFIX) echo demo ;;
    *) echo placeholder ;;
  esac
}

lint_workflow() {
  if command -v actionlint > /dev/null; then
    actionlint "$1/delivery.yml"
  else
    docker run --rm -v "$1:/repo" -w /repo rhysd/actionlint:1.7.12 delivery.yml
  fi
}

workflow=
for design in "${designs[@]}"; do
  name=$(basename "$design" .cascade.json)
  out="$work/$name"
  step "plan $name"
  "${cli[@]}" plan "$design" --out "$out" --include infrastructure,pipeline
  reference=$(find "$out" -mindepth 2 -maxdepth 2 -type d -name reference | head -n 1)
  if [ -d "$reference/infra" ]; then
    infra="$reference/infra"
    printf '%s\n' "$config" > "$infra/bicepconfig.json"

    step "bicep build ($name)"
    "$bicep" build "$infra/main.bicep" --stdout > /dev/null

    step "bicep lint ($name)"
    "$bicep" lint "$infra/main.bicep"

    step "bicep build-params ($name)"
    variables=()
    while IFS= read -r variable; do
      variables+=("$variable=$(placeholder "$variable")")
    done < <(grep -o "readEnvironmentVariable('[A-Z0-9_]*')" "$infra/main.bicepparam" | sed -E "s/readEnvironmentVariable\('(.*)'\)/\1/")
    env "${variables[@]}" "$bicep" build-params "$infra/main.bicepparam" --stdout > /dev/null
  elif ! [[ "$name" =~ ^(pipeline-aws|pipeline-gcp|pull-request-checks)$ ]]; then
    echo "error: $name has no infrastructure template; only the AWS and Google Cloud designs and the pull request checks may leave it out." >&2
    exit 1
  fi

  if [ -f "$reference/github-workflows/delivery.yml" ]; then
    step "actionlint ($name)"
    lint_workflow "$reference/github-workflows"
    workflow="$reference/github-workflows/delivery.yml"
  elif [ "$name" != web-app-azure ]; then
    echo "error: $name has no workflow; only the Azure cloud template may leave it out." >&2
    exit 1
  fi
done

# A linter that is missing or skips files would report every workflow as fine.
step "actionlint refuses a broken workflow"
if [ -z "$workflow" ]; then
  echo "error: none of the designs has a workflow, so there is nothing to break." >&2
  exit 1
fi
mkdir -p "$work/broken"
sed 's/needs: \[/needs: [no-such-job, /' "$workflow" > "$work/broken/delivery.yml"
if lint_workflow "$work/broken" > /dev/null; then
  echo "error: actionlint accepted a workflow that waits for a job that does not exist." >&2
  exit 1
fi

step "delivery references verified"
