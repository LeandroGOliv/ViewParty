# ViewParty

Browser app for sharing screens and webcams between friends, in disposable rooms
opened by link.

## Commands

Run from the root:

- `pnpm install`: install dependencies
- `pnpm dev`: start the web app and the server. Needs a `.env`: copy `.env.example`
- `pnpm dev:phone`: the same, for phones of the local network. See [docs/phone.md](docs/phone.md)
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`: all must pass before a PR
- `pnpm livekit`: start LiveKit in Docker (`pnpm livekit:stop` to stop)
- `pnpm test:integration`, `pnpm test:e2e`: need LiveKit running; CI requires them too, and
  runs WebKit in its own job, in the image of Playwright
- `pnpm production`, `pnpm production:test`: the production setup on this computer, and the
  end-to-end tests against it. See [docs/production.md](docs/production.md)
- `pnpm production:check <site>`: checks the real server from the outside. Never write its
  domain in the repository, an issue or a PR: they are public
- `pnpm check`: typecheck, lint and tests. A Git hook runs it before each push
- `pnpm measure`: compare video codecs. It takes over the screen, except in a rehearsal
- `pnpm format`: fix formatting and safe lint problems
- `pnpm --filter @viewparty/server test`: tests of one app (or `@viewparty/web`)

## Architecture

- `apps/server`: Node and Hono. `src/app.ts` has the routes, receives what it depends on
  and exports `AppType`; `src/index.ts` reads the environment and opens the port.
- `apps/web`: React and Vite, single page. It imports only types from the server and
  calls it through the client in `src/api.ts`.
- `src/app.ts` and what it imports are type-checked by the web app too, so they must
  not depend on Node's global types. `apps/web/tsconfig.browser.json` enforces this.
- `apps/server/src/livekit.ts`: the only code that administers LiveKit and
  issues tokens.
- `apps/server/src/site.ts`: delivers the built web app in production, and lists what the page may
  load and connect to.
- `scripts/rooms.sh`: the menu that administers the open rooms, installed by hand on the server.
- `compose.app.yaml` and `compose.livekit.yaml`: production, deployed separately so that a
  new app does not close the rooms. `infra/production.local.yaml` is only for trying it.
- LiveKit knows a room by a hash of its code. Never send the code to it, or to a log.
- `apps/web/src/session.ts`: enters a room. LiveKit does not tell the browser why it
  refuses someone, so the reason is asked to the server.
- `apps/web/src/route.ts`: the only two addresses, `/` and `/s/<room code>`.
- `apps/web/src/Door.tsx`: layout of the screens before and after the room.
- `apps/web/src/RoomPage.tsx`: everything that can happen to a visit to a room.
  `RoomView.tsx` is the room itself, and `use-room.ts` turns LiveKit events into state.
- `apps/web/src/stage.ts`: the rule that chooses what is on the stage. `Streams.tsx` shows the
  stage and the thumbnails: a stream changes place without being mounted again.
- `apps/web/src/use-floating.ts`: the picture-in-picture window of the browser.
- `apps/web/src/screen-share.ts`: capture and publishing options of a screen.
- `apps/web/src/capture.ts`: sends a camera or a screen to the room, and stops it if the person
  left while the browser asked for permission.
- `apps/web/src/camera.ts`: turns the webcam on and off, and chooses among many.
- `apps/web/src/quality.ts`: the qualities of a screen, and how to change them on air.
- `apps/web/src/storage.ts`: what the browser remembers. `seat.ts` is about the tab only.
- `apps/web/src/fake-room.ts`: a LiveKit room for unit tests.
- `apps/web/src/ui`: design tokens and basic components. Use the tokens of `tokens.css`
  instead of fixed colors, sizes and fonts.
- `apps/web/src/ui/IconButton.tsx` and `Menu.tsx`: the controls of a room. Their label is what
  screen readers say and what the tests look for.
- `apps/web/src/Diagnostics.tsx`: the numbers of every video, shown by the `D` key.
- `apps/web/src/use-keys.ts`: every keyboard shortcut of a room goes through it.
- `e2e/measure`: compares the codecs of a screen. See
  [docs/measuring-codecs.md](docs/measuring-codecs.md).
- `e2e/slow-network.ts`: limits the bandwidth of one page. The network conditions of the
  browser do not apply to video.
- `e2e/engines.spec.ts`: the test that also runs in Firefox. The WebKit of Playwright has no
  video on Windows, so it only opens the screens before a room.
- `apps/web/ui-test.html`: technical page for `e2e` that shows the basic components. It is
  not part of the build.
- In development, Vite proxies `/api` to the server. There is no CORS setup.
- Read the decisions in [docs/adr](docs/adr) before changing the architecture, and
  add one when making a new decision.
- Use the terms in [GLOSSARY.md](GLOSSARY.md).

## Workflow

- TDD: write the test, see it fail, then write the code. Every automatable acceptance
  criterion becomes a test.
- One branch and one PR per issue. The repository owner reviews and merges.
- Never commit secrets: the repository is public. List new variables in `.env.example`.
- Never attribute work to AI in commits, PRs or texts.

## Languages

- English: code, commits, this file, skills, agents, ADRs and other technical
  documentation.
- Portuguese (Brazil): interface, issues, PRs, and the guides that the repository owner
  reads and follows, which are the files directly in `docs/`.

## Backlog

Future ideas are issues with the `backlog` label and no milestone. When an idea is
picked, it gains acceptance criteria and a milestone, and loses the label.
