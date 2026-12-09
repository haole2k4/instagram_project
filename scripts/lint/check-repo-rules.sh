#!/usr/bin/env bash
set -euo pipefail

repo_root="$(git rev-parse --show-toplevel)"
cd "$repo_root"

# 1. Ensure no .env (except *.example) or k8s/secret.yaml is tracked in git.
tracked_secrets="$(git ls-files | grep -E '(^|/)\.env($|\.)|^k8s/secret\.yaml$' | grep -vE '\.example$' || true)"
if [[ -n "$tracked_secrets" ]]; then
  echo "ERROR: Forbidden secret/env file(s) tracked in git:" >&2
  echo "$tracked_secrets" >&2
  exit 1
fi

# 2. Syntax-check all shell scripts under scripts/agent, scripts/githooks, scripts/lint.
shopt -s nullglob
scripts_to_check=(
  scripts/agent/*.sh
  scripts/githooks/*
  scripts/lint/*.sh
)
shopt -u nullglob

if [[ "${#scripts_to_check[@]}" -eq 0 ]]; then
  echo "ERROR: No scripts found to syntax-check." >&2
  exit 1
fi

for script in "${scripts_to_check[@]}"; do
  if [[ -f "$script" ]]; then
    bash -n "$script"
  fi
done

echo "Repo rules check passed (${#scripts_to_check[@]} scripts syntax-checked, no tracked secrets)."
