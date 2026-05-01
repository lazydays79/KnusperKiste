#!/usr/bin/env bash
# compute-image-tags.sh
#
# Emits the comma-separated list of image tags for a build, according to the
# Knusperkiste Woodpecker workflow (see docs/components/woodpecker-workflow.md):
#
#   * pull_request / non-main push: emits a single ephemeral tag <sha7>
#                                   plus prints PUSH=false on stderr;
#                                   build pipelines must not push for these events.
#   * push on main:                 <sha7>,latest
#   * tag (vX.Y.Z):                 <semver>,<sha7>      (no 'latest' on tags)
#
# All values are printed to stdout, one CSV line. Side channels:
#   * stderr line `PUSH=true` or `PUSH=false` so callers can branch.
#
# The script is a pure transformation of CLI args -> string. Tested via Bats.

set -euo pipefail

usage() {
  cat >&2 <<'EOF'
Usage: compute-image-tags.sh --event <event> [--tag <tag>] [--branch <branch>] --sha <sha>

Emits stdout: comma-separated tag list, e.g. "1.4.0,abc1234".
Emits stderr: a line "PUSH=true" or "PUSH=false" indicating whether the
              build pipeline should push to the registry for this event.

Required:
  --event   Woodpecker event: 'tag', 'push', 'pull_request', 'manual'.
  --sha     Full commit SHA (>=7 chars).

Conditional:
  --tag     For --event=tag, must be a semver tag like v1.4.0.
  --branch  For --event=push, the branch name; only 'main' triggers a push.
EOF
}

semver_strip_v() {
  printf '%s\n' "${1#v}"
}

is_semver() {
  [[ "$1" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
}

short_sha() {
  local sha="$1"
  if [[ ${#sha} -lt 7 ]]; then
    echo "error: --sha must be >=7 chars, got '${sha}'" >&2
    return 1
  fi
  printf '%s\n' "${sha:0:7}"
}

main() {
  local event=""
  local tag=""
  local branch=""
  local sha=""

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --event)  event="$2"; shift 2 ;;
      --tag)    tag="$2"; shift 2 ;;
      --branch) branch="$2"; shift 2 ;;
      --sha)    sha="$2"; shift 2 ;;
      -h|--help) usage; return 0 ;;
      *) echo "error: unknown argument: $1" >&2; usage; return 2 ;;
    esac
  done

  if [[ -z "$event" || -z "$sha" ]]; then
    echo "error: --event and --sha are required" >&2
    usage
    return 2
  fi

  local sha7
  sha7="$(short_sha "$sha")"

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
      printf '%s,%s\n' "$semver" "$sha7"
      echo "PUSH=true" >&2
      ;;
    push)
      if [[ "$branch" == "main" ]]; then
        printf '%s,%s\n' "$sha7" "latest"
        echo "PUSH=true" >&2
      else
        printf '%s\n' "$sha7"
        echo "PUSH=false" >&2
      fi
      ;;
    pull_request|manual)
      printf '%s\n' "$sha7"
      echo "PUSH=false" >&2
      ;;
    *)
      echo "error: unknown --event '${event}'" >&2
      return 2
      ;;
  esac
}

# untested(bash-entrypoint): direct-invocation branch, exercised by every CI run.
# shellcheck disable=SC2128
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  main "$@" # untested(bash-entrypoint)
fi
