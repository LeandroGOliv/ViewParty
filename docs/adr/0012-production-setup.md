# 12. Run production on Coolify, as two separate services

- Status: Accepted
- Date: 2026-12-28

## Context

The server already runs Coolify, whose proxy (Traefik) owns ports 80 and 443 and gets the
certificates. TURN over TLS has to use port 443 too, or networks that only allow the web
would block it. Restarting LiveKit closes every room (ADR 2), and a new version of the app
must not do that.

## Decision

- No Caddy of our own. The proxy of Coolify does HTTPS, and shares port 443 by name: it
  ends the TLS of the TURN name and sends the rest to LiveKit (`external_tls`).
- Two Compose files, deployed separately: `compose.app.yaml` and `compose.livekit.yaml`.
- One image for the app: the server also delivers the built web app. They share the origin,
  so there is no CORS and no second web server.
- Behind the proxy, a visitor is the last address of `X-Forwarded-For`, the only one that
  the proxy wrote.
- LiveKit knows a room by a hash of its code, because it writes the names in its logs.
- In production the server refuses the public values of `.env.example`.
- `pnpm production` runs the same files on one computer, with a Traefik and a certificate
  of its own. CI runs the end-to-end tests against it.

## Consequences

- A new version of the app interrupts it for some seconds, but the videos go on. Because of
  that, it can be automatic (ADR 13).
- A new version of LiveKit, or of its settings, closes the rooms. It is always manual.
- The names of the proxy's entry point and certificate resolver are those of Coolify.
- The lists of LiveKit show neither codes nor links of rooms.
