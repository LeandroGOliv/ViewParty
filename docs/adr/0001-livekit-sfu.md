# 1. Use LiveKit (SFU) instead of P2P

- Status: Accepted
- Date: 2026-12-23

## Context

People share their screen while playing games. In a peer-to-peer mesh, whoever
streams encodes and uploads one copy of the video per viewer, which competes with
the game for upload bandwidth and processor time.

## Decision

Media goes through LiveKit, a selective forwarding unit (SFU). Each participant
sends a stream once and the server forwards it to the viewers.

## Consequences

- The streamer's cost does not grow with the number of viewers.
- We must run a media server, and its outbound traffic grows with every viewer.
- Development and integration tests need a local LiveKit.
