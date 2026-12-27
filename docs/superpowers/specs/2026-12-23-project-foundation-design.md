# Project foundation (issue #1)

## Intent

ViewParty lets a group of friends share screens and webcams in disposable rooms
opened by link. This issue builds the base every later issue depends on, and
records the decisions already made so they are not discussed again.

## Goals

- `pnpm install` and `pnpm dev` on a fresh clone start the web app and the server.
- `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build` pass from the root.
- The web app reads the health route using types that come from the server.
- `CLAUDE.md`, `GLOSSARY.md`, `README.md` and the ADRs exist, in English.
- Future ideas have one known place to live.

## Non-goals

- Product screens, visual design and LiveKit integration.
- CI, pre-push checks and branch protection (#2).

## Anti-goals

- Secrets in Git. The repository is public.
- Shared packages or abstractions that nothing uses yet.

## Constraints

- Code, commits and technical documentation in English. Interface and issues in
  Portuguese.
- No AI attribution in commits, PRs or texts.
- Automatable acceptance criteria become tests, written before the code.
- One branch and one PR per issue. The repository owner merges.

## Approaches

### Lint and formatting

| Option | Trade-off |
|---|---|
| **Biome (chosen)** | One tool and one config, fast, works with TypeScript 7. Fewer plugins and type-aware rules. |
| ESLint + Prettier | Largest ecosystem, but two tools, and `typescript-eslint` 8.77 requires TypeScript below 6.1. |
| Oxlint + Prettier | Fast, type-aware rules for TypeScript 7 through an extra package, but two tools. |

### Backlog

| Option | Trade-off |
|---|---|
| **Issues labelled `backlog`, no milestone (chosen)** | An idea can be noted at once, from any device. Lives outside the docs folder. |
| `docs/backlog.md` | Versioned next to the ADRs, but every idea needs a branch, a PR and CI once #2 protects `main`. |

## Design

### Workspace

- `apps/web`: React + Vite, single page, no server rendering.
- `apps/server`: Node + Hono.
- Node 24 and pnpm 12, pinned in the repository. TypeScript 7 in strict mode.
- `.gitattributes` forces LF, so a Windows checkout does not fail the format check.

### Server

- `GET /api/health` answers `200` with `{ "status": "ok" }`.
- The app definition is separate from the process that listens on a port, so tests
  call the app without opening a socket.
- The server exports the type of its routes. It is the only source for API types.
- The port comes from an environment variable with a default. `.env.example` lists it.

### Web

- A provisional home page, in Portuguese, shows the product name and whether the
  server is reachable: checking, available or unavailable.
- It calls the health route through Hono's typed client, importing only types from
  the server.
- In development, Vite proxies `/api` to the server. The browser sees one origin, as
  it should behind Caddy in #15, so no CORS setup is needed.

### Tests

- Vitest in both apps, with a DOM environment in the web app.
- Server: the health route status and body.
- Web: the page in its three states.
- Type contract: a type-level assertion in the web app, checked by `pnpm typecheck`.
  It is also proven once by changing the server response and watching it fail.

### Documents

- `CLAUDE.md`, short: commands, architecture, TDD rule, one branch and one PR per
  issue, languages, no AI attribution, how the backlog works.
- `GLOSSARY.md`: room, room code, group password, participant, nickname, screen
  share, stage, thumbnail.
- `docs/adr/`, one file per decision:
  1. LiveKit (SFU) instead of P2P
  2. No database
  3. Hono on the server
  4. React + Vite as a single page app
  5. No accounts
  6. TDD at three levels
  7. Biome for lint and formatting
- `README.md`: what the project is and how to run it.

### Backlog

A `backlog` label and one short issue, in Portuguese, per idea. When an idea is
picked, it gains acceptance criteria and a milestone, and loses the label.

- Room: light theme, removing a participant, password per room, maximum duration
  for occupied rooms.
- Streaming: picture-in-picture, viewer-selected quality, synchronized stage,
  webcam background blur, screen sharing from a phone.
- Operations: automatic deploy on merge, opening the app to the public.

Treated as rejected, not postponed: microphone and voice chat, accounts, native
app, high availability, multiple media servers.

## Left to the builder

File layout inside each app, exact dependency versions, port numbers, page wording
and how the root scripts run the workspaces.
