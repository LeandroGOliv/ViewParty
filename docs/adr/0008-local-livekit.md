# 8. Test video against a local LiveKit in Docker

- Status: Accepted
- Date: 2026-12-23

## Context

The integration and end-to-end tests of ADR 6 need a real LiveKit, the same on every
computer and in CI. The end-to-end test also needs a way into a room before the
product screens and the group password exist.

## Decision

- Docker Compose runs a pinned LiveKit, reachable only from the same computer.
- Its keys are public, committed and used only in development and tests. The server
  has no default keys.
- The end-to-end test issues tokens with the server module and passes them to a
  technical page that is left out of the production build.
- No route gives tokens until the group password and the join flow exist.

Since issue #8 the end-to-end tests use the product screens, and the technical page no
longer exists.

## Consequences

- Development of streaming features needs Docker, or the official LiveKit binary with
  the same configuration file.
- LiveKit announces `127.0.0.1`, so other devices on the network cannot receive video
  from it. Since issue #14, `pnpm dev:phone` opens the media ports to the network while
  testing on phones. The administration stays on the computer. See
  [Testing on a phone](../phone.md).
