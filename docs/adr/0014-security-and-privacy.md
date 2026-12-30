# 14. Protect a room of friends, and accept what that leaves out

- Status: Accepted
- Date: 2026-12-30

## Context

The app is public on the internet, and the repository too. We reviewed what could leak and to
whom (issue #59): strangers, who receives a link by accident, and a friend with bad intentions.
Without accounts (ADR 5), a network address is all that tells visitors apart.

## Decision

- The page tells the browser what it may use, with a Content-Security-Policy that starts from
  nothing. Only the files of the app run, and it connects only to itself and to LiveKit. A new
  source has to be added in `apps/server/src/site.ts`.
- The page may ask for the camera and the screen, and never for the microphone.
- Wrong passwords of a room are counted by address and by room.
- LiveKit logs only warnings and errors in production, because the level below writes the address
  of everyone who joins.
- A camera or a screen that is allowed only after leaving the room is stopped at once.
- The final image has no package managers. The app does not need them, and they have flaws too.
- Coolify may not write deployments in GitHub, which would publish the addresses of the server.
- Dependabot warns about flaws and opens a PR only for them. CI does not fail because of a new
  one, which would stop PRs that have nothing to do with it.

## Accepted risks

- The address of the site is discreet, not secret: the certificates are in public lists.
- The group password stays in the browser of who used it. It only creates rooms, and it is easy
  to change.
- Friends in the same house share the limit of wrong passwords.
- Who is removed from a room can come back with the link. The way out is another room; a real
  block needs accounts (#28).
- Anyone in a room can record it with another program. No app can prevent it.

## Consequences

- To investigate a problem with video, the level of the logs has to be raised for a while, which
  closes the rooms.
- The headers do not exist in development, where Vite delivers the page. The end-to-end tests of
  production check them.
