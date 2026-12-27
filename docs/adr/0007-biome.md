# 7. Use Biome for linting and formatting

- Status: Accepted
- Date: 2026-12-23

## Context

The project uses TypeScript 7. At the time of this decision, `typescript-eslint`
8.77 requires a TypeScript version below 6.1, so ESLint would hold the project back.

## Decision

Biome does both linting and formatting.

## Consequences

- There is one tool and one configuration file, fast enough to run before each push.
- There are fewer plugins and fewer type-aware rules than in the ESLint ecosystem.
- Markdown is excluded, because the formatter pads tables and makes diffs noisy.

## Alternatives

- ESLint and Prettier: the largest ecosystem, but two tools and an older TypeScript.
- Oxlint and Prettier: type-aware rules for TypeScript 7 through an extra package,
  but two tools.
