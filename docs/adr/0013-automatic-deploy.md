# 13. Deploy the app automatically, and only the app

- Status: Accepted
- Date: 2026-12-29

## Context

A new version of the app does not close the rooms, and a new version of LiveKit does (ADR 12).
`main` only receives what passed CI, which builds the image and tests the production setup.

## Decision

- Coolify deploys the app by itself after a merge into `main`, through its GitHub App.
- It does so only when the merge changes a file that goes into the image, or how the image is
  built and run. The list (Watch paths) is in `docs/production.md`, and a test compares it with
  what the image receives.
- LiveKit is always deployed by hand.

We rejected a deploy started by GitHub Actions: it would keep a key of the server in GitHub, to
do what Coolify already does.

## Consequences

- The list is pasted in Coolify by hand. When it changes in the repository, it has to be pasted
  again.
- Coolify builds before it stops the old version, so a failed build changes nothing. A version
  that builds and does not start takes the site down until someone goes back to the previous one.
- Without the list, every merge would deploy the app.
