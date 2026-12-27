# Local LiveKit and Video Test Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** An automated test shows browser B decoding the screen shared by browser A.

**Architecture:** LiveKit runs in Docker. The server module talks to it, and Playwright
uses that module to prepare a room for two browsers that open a technical page.

**Tech Stack:** LiveKit 1.14.1, livekit-server-sdk, livekit-client, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-23-local-livekit-and-video-test-design.md`

## Global Constraints

- Unit tests (`pnpm test`, pre-push) must not need LiveKit.
- `apps/server/src/app.ts` must not import the LiveKit module yet.
- Branch `3-local-livekit-and-video-test`, stacked on `2-ci-and-main-protection`.

## Review Focus

1. A LiveKit variable is missing or empty: the error names it. (Task 1)
2. A token for one room is used in another: refused by LiveKit. (Task 1)
3. The page cannot join: it shows an error instead of waiting forever. (Task 2)
4. The technical page is not in the production build. (Task 2)

### Task 1: LiveKit and server module

**Files:** `compose.yaml`, `infra/livekit.dev.yaml`, `.env.example`, `apps/server/src/{config,livekit}.ts`; tests `config.test.ts`, `livekit.integration.test.ts`

**Interfaces:** `readLiveKitConfig(env): LiveKitConfig` with `url`, `apiKey`, `apiSecret`;
`createLiveKit(config)` returning `createRoom(code): Promise<void>`,
`roomExists(code): Promise<boolean>`, `createToken(code, identity): Promise<string>`

- [ ] Tests: configuration; a created room exists and another does not; joining is
  accepted for the created room and refused for a room that was not created.
- [ ] See them fail, implement, see them pass, commit.

### Task 2: Technical page and end-to-end test

**Files:** `apps/web/video-test.html`, `apps/web/src/video-test.ts`, `e2e/`

- [ ] Tests: frames decoded by B grow over time; joining a room that was not created
  shows an error.
- [ ] See them fail, implement, see them pass, commit.

### Task 3: CI and documents

**Files:** `.github/workflows/ci.yml`, `README.md`, `CLAUDE.md`, `docs/adr/0008-local-livekit.md`

- [ ] Run both levels in `checks`, open the PR and see it green.
