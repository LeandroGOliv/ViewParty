# CI, pre-push check and protection of main (issue #2)

## Intent

Every PR proves that the project still works before it is merged. A faster check on
the developer's machine catches simple mistakes before the push.

## Design

- **CI:** one GitHub Actions workflow with one job, `checks`, on every PR and on every
  push to `main`. It runs typecheck, lint, tests and build. Actions are pinned by
  commit, the token can only read the contents, and the pnpm store is cached.
- **Pre-push:** `.githooks/pre-push` runs `pnpm check` (typecheck, lint and unit
  tests). The `prepare` script points Git to that folder during `pnpm install`.
- **Protection:** `.github/rulesets/main.json` describes a GitHub ruleset: changes
  only through a PR, `checks` green, no force push and no deletion, no one exempt.
  No approval is required, because GitHub does not let authors approve their own PRs.
- **PR template:** Portuguese, with the issue and the acceptance criteria.

One job keeps one required check name. Issue #3 adds its tests to the same job, so
the ruleset does not change.

## Approaches for the hook

| Option | Trade-off |
|---|---|
| **Git's `core.hooksPath` (chosen)** | No dependency. One shell file, nothing parallel or per-file. |
| Husky | Same mechanism plus a dependency. |
| Lefthook | Parallel commands and file filters we do not need, and a binary to install. |

## Constraints

- PR #29 has no CI, so the ruleset can only be turned on after it is merged.
- The hook checks the working tree, not the exact commits being pushed. CI covers that.
- `git push --no-verify` skips the hook. CI covers that too.

## Non-goals

LiveKit and end-to-end tests in CI (#3), and deploy (#16).
