# Local LiveKit and first end-to-end video test (issue #3)

## Intent

Prove early, with an automated test, that a video published in one browser reaches
another through LiveKit. Every streaming issue builds on this test.

## Design

- **LiveKit:** `compose.yaml` runs a pinned version, reachable only from this
  computer, with `infra/livekit.dev.yaml`. It announces `127.0.0.1`, uses one UDP
  port and does not create rooms by itself. `pnpm livekit` starts it and waits.
- **Server module:** `apps/server/src/livekit.ts` creates a room, tells whether a room
  exists and issues a token to join one room. No route uses it yet: a public route
  that gives tokens would skip the group password of #5.
- **Configuration:** `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`, with no
  defaults in code, so production cannot fall back to public keys. `.env.example`
  has the development values, and the tests read them from there.
- **Technical page:** `apps/web/video-test.html`, served only by Vite in development
  and left out of the build. It receives the address and the token in the URL
  fragment, shares the screen and shows how many frames it decoded.
- **Tests:** integration in `apps/server` with Vitest; end to end in `e2e` with
  Playwright and Chromium. Both run in the `checks` job, so the ruleset covers them.

## Approaches for the token of the technical page

| Option | Trade-off |
|---|---|
| **The test issues it with the server module (chosen)** | No route to protect. The page cannot be opened by hand without a token. |
| Development-only route | Easy to open by hand, but a mistake would expose it in production. |

## Non-goals

Group password, nicknames, final screens, Firefox and Safari (#14).
