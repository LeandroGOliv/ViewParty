# 10. Give each browser tab a secret seat

- Status: Accepted
- Date: 2026-12-27

## Context

Reloading the page must bring the same participant back, without a duplicate and without
taking another place in the room. LiveKit does this when the identity is the same: the new
connection replaces the old one. But everyone in the room sees the identities, so a
browser cannot simply ask for the one it wants. It could take someone else's.

## Decision

- Each tab creates a random secret, its seat, and keeps it in `sessionStorage`.
- The server turns the room code and the seat into the identity with SHA-256.
- The tab holds a Web Lock on its seat. Browsers copy `sessionStorage` when a tab is
  duplicated; the copy cannot get the lock, so it asks for a nickname and takes a seat of
  its own.

## Consequences

- The server keeps nothing, as in ADR 2.
- Who is already in a full room can come back to it.
- Leaving forgets the seat, so coming back later is a new participant.
- In a browser without Web Locks, two copies of a tab would disconnect each other.
