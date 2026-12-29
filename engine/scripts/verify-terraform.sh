#!/usr/bin/env bash
# Verifies the optional Terraform files for representative designs, with Terraform and with OpenTofu:
#   plan --include terraform → fmt -check → init -backend=false → validate →
#   test (a plan against a mocked provider, with sample values) → TFLint.
# It also breaks a file of each cloud on purpose, and gives a value the files refuse: both must fail.
#
#   engine/scripts/verify-terraform.sh <work-dir> [aws|gcp|azure ...]
#
# Needs Terraform 1.17.3, OpenTofu 1.13.13 and TFLint 0.66.0, on PATH or through TERRAFORM, TOFU and
# TFLINT. Provider plugins are downloaded and must match the checksums in engine/scripts/terraform;
# TF_PLUGIN_CACHE_DIR and TFLINT_PLUGIN_DIR keep them between runs. NEWEST_PROVIDERS=1 ignores the
# checksums and takes the newest version the files allow, to find out early that one breaks them.
#
# No cloud is contacted and nothing is deployed: the tools run with an empty environment, so they
# cannot find credentials, and the script never runs apply. Exits non-zero on the first failing step.
set -euo pipefail

work=$1
shift
repo=$(cd "$(dirname "$0")/../.." && pwd)
support="$repo/engine/scripts/terraform"
cli=(dotnet run --project "$repo/engine/src/Cascade.Cli" -c Release --no-build --)
clouds=("$@")
[ ${#clouds[@]} -gt 0 ] || clouds=(aws gcp azure)

terraform=${TERRAFORM:-terraform}
tofu=${TOFU:-tofu}
tflint=${TFLINT:-tflint}

step() { printf '\n== %s\n' "$*"; }
fail() { echo "error: $*" >&2; exit 1; }

expect_version() {
  local found
  found=$("$2" version | head -n 1 | grep -oE '[0-9]+\.[0-9]+\.[0-9]+' | head -n 1)
  [ "$found" = "$3" ] || fail "$1 $3 is required (found ${found:-none}): the files are qualified against it."
}
terraform=$(command -v "$terraform") || fail "Terraform was not found."
tofu=$(command -v "$tofu") || fail "OpenTofu was not found."
tflint=$(command -v "$tflint") || fail "TFLint was not found."
expect_version Terraform "$terraform" 1.17.3
expect_version OpenTofu "$tofu" 1.13.13
[ "$("$tflint" --version | head -n 1 | grep -oE '[0-9]+\.[0-9]+\.[0-9]+')" = 0.66.0 ] || fail "TFLint 0.66.0 is required."

rm -rf "$work"
mkdir -p "$work/home"
work=$(cd "$work" && pwd)
export TF_PLUGIN_CACHE_DIR=${TF_PLUGIN_CACHE_DIR:-$work/plugins}
export TFLINT_PLUGIN_DIR=${TFLINT_PLUGIN_DIR:-$work/tflint-plugins}
mkdir -p "$TF_PLUGIN_CACHE_DIR" "$TFLINT_PLUGIN_DIR"

# Only these variables reach the tools: no cloud credentials, and a home folder without any.
clean() {
  env -i PATH=/usr/bin:/bin HOME="$work/home" TF_PLUGIN_CACHE_DIR="$TF_PLUGIN_CACHE_DIR" \
    TFLINT_PLUGIN_DIR="$TFLINT_PLUGIN_DIR" ${GITHUB_TOKEN:+GITHUB_TOKEN="$GITHUB_TOKEN"} \
    CHECKPOINT_DISABLE=1 TF_IN_AUTOMATION=1 "$@"
}

designs() {
  local fixtures="$repo/packages/model/fixtures" templates="$repo/packages/model/templates"
  echo "$fixtures/delivery/terraform-$1.cascade.json"
  echo "$fixtures/delivery/terraform-names-$1.cascade.json"
  case $1 in
    aws) printf '%s\n' "$fixtures/readiness/aws-services.cascade.json" "$templates/web-app-aws.cascade.json" ;;
    gcp) printf '%s\n' "$fixtures/readiness/gcp-services.cascade.json" "$fixtures/designs/web-app-google-cloud.cascade.json" ;;
    azure) printf '%s\n' "$fixtures/designs/web-app-azure.cascade.json" "$fixtures/readiness/cloud-azure.cascade.json" "$fixtures/delivery/topics.cascade.json" "$fixtures/delivery/edge-names.cascade.json" ;;
  esac
}

# A sample value for each variable, by the end of its name. An unknown name fails, so a new variable needs one here.
sample() {
  case $1:$2 in
    *:name_prefix) echo '"abcdefghij-k"' ;;
    aws:region) echo '"eu-west-1"' ;;
    aws:vpc_id) echo '"vpc-0123456789abcdef0"' ;;
    aws:*_subnet_ids) echo '["subnet-0123456789abcdef0", "subnet-0123456789abcdef1"]' ;;
    aws:*_certificate_arn) echo '"arn:aws:acm:eu-west-1:123456789012:certificate/00000000-0000-0000-0000-000000000000"' ;;
    aws:*_cpu) echo 256 ;;
    aws:*_memory) echo 512 ;;
    aws:*_instance_class) echo '"db.t4g.micro"' ;;
    aws:*_node_type) echo '"cache.t4g.micro"' ;;
    aws:*_engine) echo '"sqlserver-se"' ;;
    aws:*_engine_version) echo '"9.0"' ;;
    aws:*_storage_gib) echo 20 ;;
    aws:*_nodes) echo 2 ;;
    gcp:region) echo '"europe-west1"' ;;
    gcp:project_id) echo '"mock-project"' ;;
    gcp:network) echo '"projects/mock-project/global/networks/default"' ;;
    gcp:subnetwork) echo '"projects/mock-project/regions/europe-west1/subnetworks/default"' ;;
    gcp:*_database_version) echo '"POSTGRES_18"' ;;
    gcp:*_edition) echo '"ENTERPRISE"' ;;
    gcp:*_tier) echo '"db-custom-2-7680"' ;;
    gcp:*_engine_version) echo '"VALKEY_9_0"' ;;
    gcp:*_node_type) echo '"SHARED_CORE_NANO"' ;;
    gcp:*_shards) echo 1 ;;
    azure:subscription_id) echo '"00000000-0000-0000-0000-000000000000"' ;;
    azure:resource_group_name) echo '"mock"' ;;
    azure:location) echo '"westeurope"' ;;
    azure:*_cpu) echo 0.5 ;;
    azure:*_memory) echo '"1Gi"' ;;
    azure:*_storage_mb) echo 32768 ;;
    azure:*_premium_capacity) echo 1 ;;
    azure:*_replication) echo '"ZRS"' ;;
    azure:*_sku) echo '"Premium"' ;;
    azure:*_administrator_login) echo '"shopadmin"' ;;
    azure:*_version) echo '"18"' ;;
    azure:*_sku_name) echo "\"$(azure_size "$3" "$2")\"" ;;
    *_image) echo '"registry.example.com/app:1"' ;;
    *_port) echo 8080 ;;
    *_health_path) echo '"/health"' ;;
    *_count) echo 1 ;;
    *_username) echo '"shopadmin"' ;;
    *) fail "verify-terraform.sh has no sample value for the variable $2 ($1)." ;;
  esac
}

# Each Azure service names its sizes differently: the resource that uses the variable decides.
azure_size() {
  case $(awk -v use="var.$2" '/^resource /{type=$2} index($0, use){print type; exit}' "$1/main.tf") in
    *postgresql*) echo GP_Standard_D2ds_v5 ;;
    *mssql*) echo S0 ;;
    *redis*) echo Balanced_B0 ;;
    *) fail "verify-terraform.sh does not know what uses $2." ;;
  esac
}

# variables <dir>: "name kind" per variable; kind is required, secret or default.
variables() {
  awk '
    /^variable /{ gsub(/"/, "", $2); name = $2; kind = "required" }
    /^  default /{ kind = "default" }
    /^  ephemeral /{ kind = "secret" }
    /^}/{ if (name != "") { print name, kind; name = "" } }' "$1/variables.tf"
}

# with_samples <cloud> <dir>: terraform.tfvars, and a test that plans with the same values.
with_samples() {
  local variable kind value
  mkdir -p "$2/tests"
  : > "$2/terraform.tfvars"
  {
    cat "$support/$1.tftest.hcl"
    printf '\nrun "plan" {\n  command = plan\n\n  variables {\n'
    while read -r variable kind; do
      case $kind in
        secret) echo "    $variable = \"Mock-password-123456\"" ;;
        required)
          value=$(sample "$1" "$variable" "$2")
          echo "    $variable = $value"
          echo "$variable = $value" >> "$2/terraform.tfvars"
          ;;
      esac
    done < <(variables "$2")
    printf '  }\n}\n'
  } > "$2/tests/plan.tftest.hcl"
}

# in_dir <dir> <command...>, with the output shown only when it fails.
in_dir() {
  local dir=$1 log
  shift
  log="$dir/../last.log"
  (cd "$dir" && clean "$@") > "$log" 2>&1 || { tail -n 80 "$log" >&2; return 1; }
}

initialize() {
  local tool=$1 binary=$2 cloud=$3 dir=$4
  if [ "${NEWEST_PROVIDERS:-}" = 1 ]; then
    in_dir "$dir" "$binary" init -backend=false -input=false -no-color
    grep -E '^  version ' "$dir/.terraform.lock.hcl"
  else
    cp "$support/$cloud.$tool.lock.hcl" "$dir/.terraform.lock.hcl"
    in_dir "$dir" "$binary" init -backend=false -input=false -no-color -lockfile=readonly
  fi
}

mkdir -p "$work/lint"
cp "$support/tflint.hcl" "$work/lint/.tflint.hcl"
step "TFLint rule sets"
in_dir "$work/lint" "$tflint" --init

for cloud in "${clouds[@]}"; do
  while IFS= read -r design; do
    name=$(basename "$design" .cascade.json)
    step "plan $name"
    "${cli[@]}" plan "$design" --out "$work/$cloud/$name" --include terraform
    files=$(find "$work/$cloud/$name" -mindepth 3 -maxdepth 3 -type d -path '*/reference/terraform')
    [ -n "$files" ] || fail "$name has no Terraform files."
    for tool in terraform tofu; do
      binary=${!tool}
      dir="$work/$cloud/$name/$tool/files"
      mkdir -p "$(dirname "$dir")"
      cp -R "$files" "$dir"
      step "$tool: fmt, init, validate, test ($name)"
      in_dir "$dir" "$binary" fmt -check -diff -no-color
      initialize "$tool" "$binary" "$cloud" "$dir"
      in_dir "$dir" "$binary" validate -no-color
      with_samples "$cloud" "$dir"
      in_dir "$dir" "$binary" test -no-color
    done

    step "tflint ($name)"
    in_dir "$work/$cloud/$name/terraform/files" "$tflint" --config "$work/lint/.tflint.hcl" --var-file terraform.tfvars --no-color
  done < <(designs "$cloud")

  # A check that cannot fail proves nothing. The first design of each cloud is broken twice.
  first="$work/$cloud/terraform-$cloud"
  for tool in terraform tofu; do
    binary=${!tool}
    step "$tool: broken files must fail ($cloud)"
    dir="$first/$tool/files"
    cp "$dir/main.tf" "$first/main.tf.good"
    awk '/^resource /&&!done{print; print "  no_such_argument = true"; done=1; next} {print}' "$first/main.tf.good" > "$dir/main.tf"
    if in_dir "$dir" "$binary" validate -no-color 2> /dev/null; then fail "$tool validate accepted an unknown argument."; fi
    grep -q no_such_argument "$first/$tool/last.log" || fail "$tool validate failed for another reason."
    cp "$first/main.tf.good" "$dir/main.tf"
    sed -i.bak 's/^    name_prefix = .*/    name_prefix = "Not--valid"/' "$dir/tests/plan.tftest.hcl"
    rm "$dir/tests/plan.tftest.hcl.bak"
    if in_dir "$dir" "$binary" test -no-color 2> /dev/null; then fail "$tool test accepted a prefix the files refuse."; fi
    grep -q 'lowercase letters, digits and single hyphens' "$first/$tool/last.log" || fail "$tool test failed for another reason."
  done
done

step "Terraform files verified"
