# Project Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pnpm monorepo where a minimal React page reads a typed health route from a Hono server, with the project's documents and backlog in place.

**Architecture:** `apps/server` exports its route types; `apps/web` imports only those types and calls the API through Hono's client. Vite proxies `/api` in development, so the browser sees one origin.

**Tech Stack:** Node 24, pnpm 12, TypeScript 7, Hono 5, React 19, Vite 8, Vitest 5, Testing Library, jsdom, Biome 2.

**Spec:** `docs/superpowers/specs/2026-12-23-project-foundation-design.md`

## Global Constraints

- Code, commits and technical documents in English. Interface and issues in Portuguese.
- No AI attribution in commits, PRs, documents or texts.
- No secrets in Git.
- TypeScript strict mode. No package shared between the apps.
- Tests are written, and seen failing, before the code.
- All work happens on branch `1-project-foundation`.
- Independent slow commands run in parallel.

## Review Focus

1. Server is down, so the Vite proxy answers 500: the page shows unavailable. (Task 2)
2. Server accepts the connection but never answers: the page leaves "checking" after 5 seconds. (Task 2)
3. `/api/health` answers 200 with HTML, as a misconfigured proxy does: unavailable, no crash. (Task 2)
4. `PORT` is not a valid port: the server refuses to start and names the variable. (Task 1)
5. Fresh clone without `.env`: `pnpm dev` still works with defaults. (Tasks 1 and 2)

## File Structure

| Path | Responsibility |
|---|---|
| `package.json`, `pnpm-workspace.yaml`, `.nvmrc` | Workspace, root scripts, pinned versions |
| `tsconfig.base.json`, `biome.json`, `.gitattributes`, `.gitignore`, `.env.example` | Shared configuration |
| `apps/server/src/app.ts` | Routes and `AppType` |
| `apps/server/src/config.ts` | Reading environment variables |
| `apps/server/src/index.ts` | Listening on the port |
| `apps/web/src/api.ts` | Typed client and availability check |
| `apps/web/src/App.tsx`, `main.tsx` | Provisional page and its mounting |
| `CLAUDE.md`, `GLOSSARY.md`, `README.md`, `docs/adr/` | Documents |

---

### Task 1: Workspace and server

**Files:**
- Create: the root files above, `apps/server/{package.json,tsconfig.json,tsconfig.build.json}`, `apps/server/src/{app,config,index}.ts`
- Test: `apps/server/src/app.test.ts`, `apps/server/src/config.test.ts`

**Interfaces:**
- Produces: package `@viewparty/server`, whose `.` export has `types` pointing at `src/app.ts`; `app`; `type AppType = typeof app`; `readPort(env: Record<string, string | undefined>): number`

- [ ] **Step 1: Create the workspace configuration**
  - Root `package.json`: private, `"type": "module"`, `packageManager: "pnpm@12.8.1"`, `engines.node: ">=24 <25"`. `.nvmrc`: `24.22.1`.
  - Root scripts: `dev`, `build`, `typecheck` and `test` run the same script in both apps in parallel through pnpm filters; `lint` is `biome check .`; `format` is `biome check --write .`.
  - `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `noEmit`.
  - `biome.json`: recommended rules, space indentation, Git ignore file respected.
  - `.gitattributes`: `* text=auto eol=lf`.
  - `.gitignore`: `node_modules`, `dist`, `.env`, `.env.*`, `!.env.example`, `coverage`, `*.log`.
  - `.env.example`: `PORT=3000`, with a comment that the default applies when it is absent.
- [ ] **Step 2: Create the server package**
  - Dependencies: `hono`, `@hono/node-server`. Development: `typescript`, `vitest`, `@types/node`. Commit the lockfile.
  - `dev`: `node --watch --env-file-if-exists=../../.env src/index.ts` (Node 24 strips types itself).
  - `build`: `tsc -p tsconfig.build.json`, emitting `dist` without tests, using `rewriteRelativeImportExtensions`. `start`: `node dist/index.js`. `typecheck`: `tsc`. `test`: `vitest run`.
- [ ] **Step 3: Write the failing tests**

```ts
it("reports that the server is healthy", async () => {
  const response = await app.request("/api/health");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

it("uses port 3000 when PORT is absent or empty", () => {
  expect(readPort({})).toBe(3000);
  expect(readPort({ PORT: "" })).toBe(3000);
});
it("reads PORT", () => expect(readPort({ PORT: "4000" })).toBe(4000));
it.each(["abc", "0", "65536", "30.5", "-1"])("rejects PORT=%s", (PORT) => {
  expect(() => readPort({ PORT })).toThrow(/PORT/);
});
```

- [ ] **Step 4: Run `pnpm --filter @viewparty/server test`.** Expected: FAIL, modules not found.
- [ ] **Step 5: Implement `app.ts`, `config.ts` and `index.ts`.** Chain the route on `new Hono()` so `AppType` carries it, and return `status` as the literal type `"ok"`. `app.ts` must not use Node types, since the web app type-checks it.
- [ ] **Step 6: Verify.** Tests, `typecheck`, `build` and `pnpm lint` pass. Without a `.env`, `pnpm --filter @viewparty/server dev` answers `{"status":"ok"}` at `http://localhost:3000/api/health`; so does `start` after the build.
- [ ] **Step 7: Commit** the workspace, server, spec and plan: `feat: add workspace and server with health route`

### Task 2: Web app

**Files:**
- Create: `apps/web/{package.json,tsconfig.json,vite.config.ts,index.html}`, `apps/web/src/{api.ts,App.tsx,main.tsx}`
- Test: `apps/web/src/api.test.ts`, `apps/web/src/App.test.tsx`

**Interfaces:**
- Consumes: `AppType` from `@viewparty/server`, as `import type`; `readPort` semantics (`PORT`, default 3000)
- Produces: `api` (the `hc<AppType>("/")` client); `isServerAvailable(): Promise<boolean>`, which never rejects; `App()`

- [ ] **Step 1: Create the web package**
  - Dependencies: `react`, `react-dom`, `hono`. Development: `@viewparty/server` (`workspace:*`), `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, React and Node types.
  - `index.html`: `lang="pt-BR"`, title `ViewParty`.
  - `vite.config.ts`: jsdom test environment; proxy `/api` to `http://localhost:<PORT>`, with `PORT` read from the root `.env` through `loadEnv`, default 3000.
  - `build`: `vite build`. `typecheck`: `tsc`, covering tests too.
- [ ] **Step 2: Write the failing tests**

In `api.test.ts`, with `fetch` stubbed:

```ts
it("matches the health contract of the server", () => {
  expectTypeOf<InferResponseType<typeof api.api.health.$get>>()
    .toEqualTypeOf<{ status: "ok" }>();
});
```

| Test name | `fetch` stub | `isServerAvailable()` |
|---|---|---|
| is available when the server is healthy | 200, `{"status":"ok"}` | `true` |
| is unavailable when the proxy answers 500 | 500, empty body | `false` |
| is unavailable when the network fails | rejects with `TypeError` | `false` |
| is unavailable when the answer is not JSON | 200, `<html></html>` | `false` |
| gives up after 5 seconds | rejects only when its `signal` aborts | `false` |

For the last one, stub `AbortSignal.timeout` to return an aborted signal and assert it was called with `5000`, so the test does not wait.

In `App.test.tsx`, with `isServerAvailable` mocked, each test also expects a level 1 heading `ViewParty`:

| State | Mock | Text in the element with role `status` |
|---|---|---|
| checking | never resolves | `Verificando o servidor…` |
| available | resolves `true` | `Servidor disponível` |
| unavailable | resolves `false` | `Servidor indisponível` |

- [ ] **Step 3: Run `pnpm --filter @viewparty/web test`.** Expected: FAIL, modules not found.
- [ ] **Step 4: Implement `api.ts`, `App.tsx` and `main.tsx`.** No styling beyond the browser default: design belongs to #4.
- [ ] **Step 5: Verify.** From the root, `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass.
- [ ] **Step 6: Prove the type contract.** Temporarily change the server's `"ok"` to `"up"`: the web typecheck must FAIL. Restore it: PASS.
- [ ] **Step 7: Check in a browser.** `pnpm dev` without a `.env` shows `Servidor disponível`. Stop only the server and reload: `Servidor indisponível`.
- [ ] **Step 8: Commit:** `feat: add web app that reads the server health`

### Task 3: Documents

**Files:**
- Create: `CLAUDE.md`, `GLOSSARY.md`, `README.md`, `docs/adr/0001-livekit-sfu.md`, `0002-no-database.md`, `0003-hono.md`, `0004-react-vite-spa.md`, `0005-no-accounts.md`, `0006-tdd-three-levels.md`, `0007-biome.md`

**Interfaces:**
- Consumes: root scripts from Task 1

- [ ] **Step 1: Write the ADRs.** Each has Status (Accepted), Context, Decision and Consequences, at most one page. The reasons come from the technical notes of issue #1; 0007 comes from the spec's approaches table. State the costs too: 0001 needs a media server, 0002 loses open rooms on a LiveKit restart, 0005 has no room owner.
- [ ] **Step 2: Write `GLOSSARY.md`.** One or two sentences each, consistent with issues #5 to #12: room, room code, group password, participant, nickname, screen share, stage, thumbnail.
- [ ] **Step 3: Write `CLAUDE.md`,** under 60 lines: commands, architecture, TDD rule, one branch and one PR per issue with the owner merging, languages, no AI attribution, links to the glossary and ADRs, and the backlog rule (label `backlog`, no milestone; when picked, an idea gains acceptance criteria and a milestone and loses the label).
- [ ] **Step 4: Write `README.md`:** what ViewParty is, current status, requirements (Node 24, pnpm 12), how to run, scripts, license.
- [ ] **Step 5: Verify.** Run every command cited in `CLAUDE.md` and `README.md`; every relative link resolves.
- [ ] **Step 6: Commit:** `docs: add project guide, glossary and decision records`

### Task 4: Backlog on GitHub

- [ ] **Step 1: Create the label** `backlog`, description `Ideia futura, ainda sem etapa`. List existing issues first, so a rerun creates no duplicates.
- [ ] **Step 2: Create 11 issues** with that label and no milestone. Body: one or two sentences on the idea, plus the issue that postponed it.

| Title | Postponed in |
|---|---|
| Tema claro | #4 |
| Expulsar participante da sala | #7 |
| Senha por sala | #5 |
| Duração máxima para salas com gente dentro | #7 |
| Janela flutuante (picture-in-picture) | #12 |
| Escolha de qualidade por quem assiste | #10 |
| Sincronizar o destaque entre os participantes | #12 |
| Desfoque de fundo na webcam | #11 |
| Transmitir a tela pelo celular | #14 |
| Deploy automático a cada merge | #16 |
| Abrir o app ao público | #17 |

- [ ] **Step 3: Verify.** `gh issue list --label backlog` shows 11 issues, none with a milestone.

### Task 5: Fresh clone check

- [ ] **Step 1:** Clone the branch from the local repository into a temporary directory and run `pnpm install --frozen-lockfile`.
- [ ] **Step 2:** Run `typecheck`, `lint`, `test` and `build` there in parallel. Expected: all pass, with LF line endings despite `core.autocrlf=true`.
- [ ] **Step 3:** Run `pnpm dev` there. Expected: `/api/health` answers through the Vite address.
- [ ] **Step 4:** Compare the results with each acceptance criterion of issue #1 and report any gap.
