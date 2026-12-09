# AGENTS.md

Rules for AI agents in `haole2k4/instagram_project`.

## Worktree Before Edit
- Every edit must run in its own worktree and non-`master` branch from `origin/master`.
- Check `pwd` before editing: if `git rev-parse --git-dir` == `git rev-parse --git-common-dir` (main checkout), run `./scripts/agent/new-worktree.sh <type/short-kebab> <agent> '<glob>'...` and STOP (reopen in `../instagram_project.worktrees/<name>` or pass absolute paths / `git -C`). Never use `git worktree add` manually.

## Git & PR Target
- Target `haole2k4/instagram_project` (`master`) only. NEVER PR, fetch, merge, rebase, or push to `doanhdai/instagram_project`:
  `gh pr create --repo haole2k4/instagram_project --base master --head <branch>`
- Rebase onto `origin/master` before finishing. On merge or abort, run `./scripts/agent/claims.sh rm` before deleting the worktree/branch.

## Testing & Resources
- Backend: run targeted tests only (`cd backend_instagram && ./mvnw -Dtest=<TestClassList> test`) with Testcontainers/mocks. Never run full `./mvnw test` in parallel worktrees (Testcontainers OOM); full suite runs sequentially at merge.
- Frontend: run `pnpm build`, `pnpm run lint:ui`, `pnpm run lint:i18n` in `Social-app-fontend/`.

## Scope, Shared Files & Isolation
- Edit only `.agent-scope` paths; check `scripts/agent/claims.sh list` before starting/committing.
- Shared paths (`scripts/agent/shared-paths.txt`): avoid editing; if required, use a separate minimal commit with `AGENT_ALLOW_SHARED=1` and `shared:` prefix, else propose in your report.
- Never add dependencies or edit DB schemas (`entity/*`, `migration/*`); propose in your report.
- i18n (`Social-app-fontend/public/locales/{en,vi}/translation.json`): add keys to both `en` and `vi` in an alphabetical top-level feature group; never touch other keys.
- Never inspect other agents' branches/diffs; coordinate via `scripts/agent/claims.sh`.
