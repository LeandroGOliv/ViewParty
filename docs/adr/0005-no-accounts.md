# 5. Do not have accounts

- Status: Accepted
- Date: 2026-12-23

## Context

ViewParty is for a group of friends. Accounts would add friction and personal data
to protect. The address is public, so strangers must not be able to create rooms
and consume the server's traffic.

## Decision

- Creating a room requires the group password.
- Joining requires only the link, which carries a random room code, and a nickname.
- No participant owns a room.

## Consequences

- Anyone with the link can join, so the room code must be impossible to guess.
- Nicknames are not unique and do not prove who someone is.
- Nobody can approve or remove participants.
