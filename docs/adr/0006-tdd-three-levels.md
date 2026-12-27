# 6. Practice TDD at three levels

- Status: Accepted
- Date: 2026-12-23

## Context

The riskiest parts of ViewParty live between the browser, the server and LiveKit.
Mocks alone would not show that video actually arrives.

## Decision

Tests are written before the code, at three levels:

1. **Unit:** logic, routes and components, without external services.
2. **Integration:** the server against a real LiveKit.
3. **End to end:** real browsers, checking that video frames are decoded.

## Consequences

- Every automatable acceptance criterion has a test.
- The integration and end-to-end levels need LiveKit running and are slower. They
  arrive with issue #3.
