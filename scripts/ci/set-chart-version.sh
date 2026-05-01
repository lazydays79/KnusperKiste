#!/usr/bin/env bash
# set-chart-version.sh
#
# Updates Chart.appVersion (and conditionally Chart.version) in a Helm Chart.yaml
# according to the Knusperkiste Woodpecker workflow rules
# (see docs/components/woodpecker-workflow.md and docs/components/helm-chart.md):
#
#   * On a semver git tag (vX.Y.Z) -> appVersion := <semver>, version := <semver>
#   * On a push to main             -> appVersion := <sha7>, version unchanged
#   * Otherwise (PR/branch)         -> no-op (exit 0); chart values stay as-is
#
# The function is intentionally a pure transformation over the inputs CI_EVENT,
# CI_COMMIT_TAG/CI_COMMIT_BRANCH and CI_COMMIT_SHA. No git calls, no network,
# no implicit defaults. Tested via Bats; see tests/ci/set-chart-version.bats.

set -euo pipefail

usage() {
  cat >&2 <<'EOF'
Usage: set-chart-version.sh --chart <path/to/Chart.yaml> [--event <event>]
                            [--tag <tag>] [--branch <branch>] [--sha <sha>]

Required:
  --chart    Path to Chart.yaml that should be updated.

Selectors (exactly one of --tag, --branch must be given when --event is push or tag):
  --event    Woodpecker event name: 'tag', 'push', 'pull_request' or 'manual'.
  --tag      Git tag, e.g. v1.4.0. Used when --event=tag.
  --branch   Git branch, e.g. main. Used when --event=push.
  --sha      Full commit SHA. Required for --event=push. The first 7 chars
             are used as the appVersion.

Behaviour:
  - --event=tag and --tag matches v<semver>: writes appVersion and version to <semver>.
  - --event=push and --branch=main: writes appVersion to <sha7>, leaves version.
  - all other inputs: prints a one-line note and exits 0 (no-op).

Errors:
  - Missing --chart, missing yq, or invalid semver tag exit non-zero.
EOF
}

# semver_strip_v
#   Stdin: a tag string. Stdout: tag without leading 'v', if present.
semver_strip_v() {
  local tag="$1"
  printf '%s\n' "${tag#v}"
}

# is_semver
#   Returns 0 if argument looks like X.Y.Z with non-negative integers.
#   Pre-releases and build metadata are intentionally rejected here:
#   the workflow only releases plain X.Y.Z (see woodpecker-workflow.md).
is_semver() {
  [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
}

# short_sha
#   Stdin: a SHA. Stdout: first 7 characters.
short_sha() {
  local sha="$1"
  if [[ ${#sha} -lt 7 ]]; then
    echo "error: --sha must be at least 7 characters long, got '${sha}'" >&2
    return 1
  fi
  printf '%s\n' "${sha:0:7}"
}

# require_yq
#   Verifies yq is on PATH.
require_yq() {
  if ! command -v yq >/dev/null 2>&1; then
    echo "error: 'yq' is required but not found on PATH" >&2
    return 1
  fi
}

# write_chart_yaml
#   Args: chart_path app_version [chart_version]
#   Writes the values into Chart.yaml in place. If chart_version is empty, only
#   appVersion is written.
write_chart_yaml() {
  local chart="$1"
  local app_version="$2"
  local chart_version="${3-}"

  require_yq

  if [[ ! -f "$chart" ]]; then
    echo "error: chart file not found: ${chart}" >&2
    return 1
  fi

  yq -i ".appVersion = \"${app_version}\"" "$chart"
  if [[ -n "$chart_version" ]]; then
    yq -i ".version = \"${chart_version}\"" "$chart"
  fi
}

main() {
  local chart=""
  local event=""
  local tag=""
  local branch=""
  local sha=""

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --chart)  chart="$2"; shift 2 ;;
      --event)  event="$2"; shift 2 ;;
      --tag)    tag="$2"; shift 2 ;;
      --branch) branch="$2"; shift 2 ;;
      --sha)    sha="$2"; shift 2 ;;
      -h|--help) usage; return 0 ;;
      *) echo "error: unknown argument: $1" >&2; usage; return 2 ;;
    esac
  done

  if [[ -z "$chart" ]]; then
    echo "error: --chart is required" >&2
    usage
    return 2
  fi

  case "$event" in
    tag)
      if [[ -z "$tag" ]]; then
        echo "error: --event=tag requires --tag" >&2
        return 2
      fi
      local semver
      semver="$(semver_strip_v "$tag")"
      if ! is_semver "$semver"; then
        echo "error: tag '${tag}' is not a plain semver vX.Y.Z" >&2
        return 1
      fi
      write_chart_yaml "$chart" "$semver" "$semver"
      echo "set-chart-version: tag release; appVersion=${semver}, version=${semver}"
      ;;
    push)
      if [[ "$branch" != "main" ]]; then
        echo "set-chart-version: push on non-main branch '${branch}', no-op"
        return 0
      fi
      if [[ -z "$sha" ]]; then
        echo "error: --event=push --branch=main requires --sha" >&2
        return 2
      fi
      local sha7
      sha7="$(short_sha "$sha")"
      write_chart_yaml "$chart" "$sha7" ""
      echo "set-chart-version: main push; appVersion=${sha7}, version unchanged"
      ;;
    ""|pull_request|manual)
      echo "set-chart-version: event='${event:-<empty>}', no-op"
      return 0
      ;;
    *)
      echo "error: unknown --event '${event}'" >&2
      return 2
      ;;
  esac
}

# Allow sourcing for tests without running main.
# When sourced (e.g. by Bats), $0 differs from ${BASH_SOURCE[0]}.
# untested(bash-entrypoint): the only branch executed when the script is
# invoked directly; running it under Bats would re-enter main and pollute
# tests. The branch is exercised by every CI invocation.
# shellcheck disable=SC2128
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@" # untested(bash-entrypoint): see comment above
fi
