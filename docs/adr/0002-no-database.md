# 2. Do not use a database

- Status: Accepted
- Date: 2026-12-23

## Context

Rooms are disposable, there are no accounts and there is no history to keep.

## Decision

LiveKit holds the state of the rooms. ViewParty has no database.

## Consequences

- There are no migrations, backups or stored personal data to look after.
- Restarting LiveKit closes every open room.
- What the server has to remember about a room goes in its metadata in LiveKit, which everyone in
  the room can read: the hash of its password (#20) and its maximum duration (#21).
- Any feature that must remember something between rooms has to revisit this decision.
