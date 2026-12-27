# 4. Build the web app as a React and Vite single page

- Status: Accepted
- Date: 2026-12-23

## Context

The product is an interactive room behind a private link. It gains nothing from
search engines or from HTML rendered on the server.

## Decision

The web app is a single page built with React and Vite, without server rendering.

## Consequences

- The build is a set of static files that any web server can deliver.
- The page shows nothing until its JavaScript loads.
- The web server must return the page for room links opened directly.
