# CI and Main Protection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Broken changes are stopped before the push and before the merge.

**Architecture:** A native Git hook and a single CI job run the same root scripts. The
protection of `main` is a versioned ruleset applied with `gh`.

**Tech Stack:** Git hooks, GitHub Actions, GitHub rulesets, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-23-ci-and-main-protection-design.md`

## Global Constraints

- Third-party actions pinned by full commit SHA. Workflow permission: `contents: read`.
- The hook must be installed by `pnpm install` alone.
- Branch `2-ci-and-main-protection`, stacked on `1-project-foundation`.

## Review Focus

1. Git exports `GIT_DIR` to hooks: tests that create repositories must not touch this one. (Task 1)
2. `pnpm install` outside a Git repository still succeeds. (Task 1)
3. The hook is executable on Linux and macOS, although it is committed from Windows. (Task 1)

### Task 1: Pre-push check

**Files:** `.githooks/pre-push`, `scripts/pre-push.test.mjs`, `package.json`

- [ ] Write tests, using temporary repositories: a push is refused when `check` fails; a
  push is accepted when it passes; `prepare` sets `core.hooksPath`; `prepare` succeeds
  outside a repository; the committed hook has mode `100755`.
- [ ] Run `node --test scripts/` and see them fail.
- [ ] Add the hook and the root scripts `prepare`, `check` and `test`.
- [ ] Run the tests again: all pass. Commit.

### Task 2: CI, ruleset and PR template

**Files:** `.github/workflows/ci.yml`, `.github/rulesets/main.json`, `.github/pull_request_template.md`, `README.md`, `CLAUDE.md`

- [ ] Add the files and document the hook and how to apply the ruleset.
- [ ] Open the PR and see `checks` turn green.
- [ ] Open a temporary PR with a type error, a lint error and a failing test, one commit
  each, see each turn red, and close it.
