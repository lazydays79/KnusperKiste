#!/usr/bin/env bats
# Tests for scripts/ci/set-chart-version.sh.
#
# Anchors to docs/components/woodpecker-workflow.md (helper scripts) and
# docs/components/helm-chart.md (Chart.appVersion / Chart.version semantics):
#   - tag release: appVersion = <semver>, version = <semver>
#   - main push: appVersion = <sha7>, version unchanged
#   - other events: no-op

setup() {
  REPO_ROOT="$(cd "$(dirname "$BATS_TEST_FILENAME")/../.." && pwd)"
  SCRIPT="${REPO_ROOT}/scripts/ci/set-chart-version.sh"

  TMP="$(mktemp -d)"
  CHART="${TMP}/Chart.yaml"
  cat >"$CHART" <<'EOF'
apiVersion: v2
name: knusperkiste
version: 0.1.0
appVersion: 0.1.0
EOF
}

teardown() {
  rm -rf "$TMP"
}

# --- pure-function tests via sourcing -----------------------------------------

@test "semver_strip_v removes leading v" {
  source "$SCRIPT"
  run semver_strip_v "v1.4.0"
  [ "$status" -eq 0 ]
  [ "$output" = "1.4.0" ]
}

@test "semver_strip_v leaves bare semver intact" {
  source "$SCRIPT"
  run semver_strip_v "1.4.0"
  [ "$status" -eq 0 ]
  [ "$output" = "1.4.0" ]
}

@test "is_semver accepts X.Y.Z" {
  source "$SCRIPT"
  run is_semver "1.4.0"
  [ "$status" -eq 0 ]
}

@test "is_semver rejects pre-release" {
  source "$SCRIPT"
  run is_semver "1.4.0-rc1"
  [ "$status" -ne 0 ]
}

@test "is_semver rejects empty" {
  source "$SCRIPT"
  run is_semver ""
  [ "$status" -ne 0 ]
}

@test "is_semver rejects non-numeric" {
  source "$SCRIPT"
  run is_semver "abc"
  [ "$status" -ne 0 ]
}

@test "short_sha returns first 7 chars" {
  source "$SCRIPT"
  run short_sha "abcdef1234567890"
  [ "$status" -eq 0 ]
  [ "$output" = "abcdef1" ]
}

@test "short_sha rejects sha shorter than 7 chars" {
  source "$SCRIPT"
  run short_sha "abc"
  [ "$status" -ne 0 ]
  [[ "$output" == *"--sha must be at least 7 characters"* ]]
}

# --- end-to-end CLI tests -----------------------------------------------------

@test "tag release writes appVersion and version" {
  run "$SCRIPT" --chart "$CHART" --event tag --tag v1.4.0
  [ "$status" -eq 0 ]
  run yq '.appVersion' "$CHART"
  [ "$output" = "1.4.0" ]
  run yq '.version' "$CHART"
  [ "$output" = "1.4.0" ]
}

@test "tag release without v prefix is rejected as non-semver only when malformed" {
  # Plain '1.4.0' as tag is also accepted: semver_strip_v returns it unchanged.
  run "$SCRIPT" --chart "$CHART" --event tag --tag 1.4.0
  [ "$status" -eq 0 ]
  run yq '.appVersion' "$CHART"
  [ "$output" = "1.4.0" ]
}

@test "tag release rejects pre-release tags" {
  run "$SCRIPT" --chart "$CHART" --event tag --tag v1.4.0-rc1
  [ "$status" -ne 0 ]
  [[ "$output" == *"not a plain semver"* ]]
}

@test "tag release without --tag fails" {
  run "$SCRIPT" --chart "$CHART" --event tag
  [ "$status" -ne 0 ]
  [[ "$output" == *"requires --tag"* ]]
}

@test "main push writes appVersion to sha7 and leaves version" {
  run "$SCRIPT" --chart "$CHART" --event push --branch main --sha 0123456789abcdef
  [ "$status" -eq 0 ]
  run yq '.appVersion' "$CHART"
  [ "$output" = "0123456" ]
  run yq '.version' "$CHART"
  [ "$output" = "0.1.0" ]
}

@test "non-main push is no-op" {
  run "$SCRIPT" --chart "$CHART" --event push --branch feature/foo --sha 0123456789abcdef
  [ "$status" -eq 0 ]
  [[ "$output" == *"no-op"* ]]
  run yq '.appVersion' "$CHART"
  [ "$output" = "0.1.0" ]
}

@test "main push without --sha fails" {
  run "$SCRIPT" --chart "$CHART" --event push --branch main
  [ "$status" -ne 0 ]
  [[ "$output" == *"requires --sha"* ]]
}

@test "pull_request event is no-op" {
  run "$SCRIPT" --chart "$CHART" --event pull_request
  [ "$status" -eq 0 ]
  [[ "$output" == *"no-op"* ]]
  run yq '.appVersion' "$CHART"
  [ "$output" = "0.1.0" ]
}

@test "manual event is no-op" {
  run "$SCRIPT" --chart "$CHART" --event manual
  [ "$status" -eq 0 ]
  [[ "$output" == *"no-op"* ]]
}

@test "missing --chart fails" {
  run "$SCRIPT" --event push --branch main --sha 0123456789abcdef
  [ "$status" -ne 0 ]
  [[ "$output" == *"--chart is required"* ]]
}

@test "unknown event fails" {
  run "$SCRIPT" --chart "$CHART" --event whatever
  [ "$status" -ne 0 ]
  [[ "$output" == *"unknown --event"* ]]
}

@test "unknown argument fails" {
  run "$SCRIPT" --chart "$CHART" --foo bar
  [ "$status" -ne 0 ]
  [[ "$output" == *"unknown argument"* ]]
}

@test "missing chart file fails" {
  run "$SCRIPT" --chart "${TMP}/does-not-exist.yaml" --event tag --tag v1.4.0
  [ "$status" -ne 0 ]
  [[ "$output" == *"chart file not found"* ]]
}

@test "help flag exits 0" {
  run "$SCRIPT" --help
  [ "$status" -eq 0 ]
}
