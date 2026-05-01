#!/usr/bin/env bats
# Tests for scripts/ci/compute-image-tags.sh.
#
# Anchors to docs/components/woodpecker-workflow.md (image tag strategy):
#   - PR / non-main push: only <sha7>, push disabled
#   - main push:          <sha7>,latest, push enabled
#   - tag (vX.Y.Z):       <semver>,<sha7>, push enabled (no 'latest' on tags)

setup() {
  REPO_ROOT="$(cd "$(dirname "$BATS_TEST_FILENAME")/../.." && pwd)"
  SCRIPT="${REPO_ROOT}/scripts/ci/compute-image-tags.sh"
}

# Helper: invoke and split combined output into stdout-line / stderr-line.
# We use 2>&1 redirection variants per test for clarity.

@test "tag release emits semver and sha7, push=true" {
  run bash -c "'$SCRIPT' --event tag --tag v1.4.0 --sha 0123456789abcdef 2>/tmp/err"
  [ "$status" -eq 0 ]
  [ "$output" = "1.4.0,0123456" ]
  err="$(cat /tmp/err)"
  [ "$err" = "PUSH=true" ]
}

@test "tag release rejects pre-release semver" {
  run "$SCRIPT" --event tag --tag v1.4.0-rc1 --sha 0123456789abcdef
  [ "$status" -ne 0 ]
  [[ "$output" == *"not a plain semver"* ]]
}

@test "tag release without --tag fails" {
  run "$SCRIPT" --event tag --sha 0123456789abcdef
  [ "$status" -ne 0 ]
  [[ "$output" == *"requires --tag"* ]]
}

@test "main push emits sha7,latest and push=true" {
  run bash -c "'$SCRIPT' --event push --branch main --sha 0123456789abcdef 2>/tmp/err"
  [ "$status" -eq 0 ]
  [ "$output" = "0123456,latest" ]
  err="$(cat /tmp/err)"
  [ "$err" = "PUSH=true" ]
}

@test "non-main push emits sha7 only and push=false" {
  run bash -c "'$SCRIPT' --event push --branch feature/foo --sha 0123456789abcdef 2>/tmp/err"
  [ "$status" -eq 0 ]
  [ "$output" = "0123456" ]
  err="$(cat /tmp/err)"
  [ "$err" = "PUSH=false" ]
}

@test "pull_request emits sha7 only and push=false" {
  run bash -c "'$SCRIPT' --event pull_request --sha 0123456789abcdef 2>/tmp/err"
  [ "$status" -eq 0 ]
  [ "$output" = "0123456" ]
  err="$(cat /tmp/err)"
  [ "$err" = "PUSH=false" ]
}

@test "manual emits sha7 only and push=false" {
  run bash -c "'$SCRIPT' --event manual --sha 0123456789abcdef 2>/tmp/err"
  [ "$status" -eq 0 ]
  [ "$output" = "0123456" ]
  err="$(cat /tmp/err)"
  [ "$err" = "PUSH=false" ]
}

@test "missing --event fails" {
  run "$SCRIPT" --sha 0123456789abcdef
  [ "$status" -ne 0 ]
  [[ "$output" == *"--event and --sha are required"* ]]
}

@test "missing --sha fails" {
  run "$SCRIPT" --event push --branch main
  [ "$status" -ne 0 ]
  [[ "$output" == *"--event and --sha are required"* ]]
}

@test "short --sha (<7) fails" {
  run "$SCRIPT" --event push --branch main --sha abc
  [ "$status" -ne 0 ]
  [[ "$output" == *"--sha must be >=7 chars"* ]]
}

@test "unknown event fails" {
  run "$SCRIPT" --event whatever --sha 0123456789abcdef
  [ "$status" -ne 0 ]
  [[ "$output" == *"unknown --event"* ]]
}

@test "unknown argument fails" {
  run "$SCRIPT" --event push --branch main --sha 0123456789abcdef --foo bar
  [ "$status" -ne 0 ]
  [[ "$output" == *"unknown argument"* ]]
}

@test "help flag exits 0" {
  run "$SCRIPT" --help
  [ "$status" -eq 0 ]
}

@test "tag release without v prefix is accepted if it parses as semver" {
  run bash -c "'$SCRIPT' --event tag --tag 1.4.0 --sha 0123456789abcdef 2>/tmp/err"
  [ "$status" -eq 0 ]
  [ "$output" = "1.4.0,0123456" ]
}
