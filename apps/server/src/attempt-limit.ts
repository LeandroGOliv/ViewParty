type Limit = { max: number; periodMs: number; now: () => number };

/** Counts attempts by origin, in memory: there is only one server process. */
export function createAttemptLimit({ max, periodMs, now }: Limit) {
  const origins = new Map<string, { count: number; forgetAt: number }>();

  function forgetOld() {
    for (const [origin, { forgetAt }] of origins) {
      if (forgetAt <= now()) origins.delete(origin);
    }
  }

  return {
    /**
     * Counts one attempt before it is checked, so that simultaneous attempts cannot
     * escape. Returns how long the origin has to wait: zero when it may go on.
     */
    attempt(origin: string): number {
      forgetOld();
      const known = origins.get(origin);
      if (known && known.count >= max) return known.forgetAt - now();

      origins.set(origin, {
        count: (known?.count ?? 0) + 1,
        forgetAt: now() + periodMs,
      });
      return 0;
    },

    reset(origin: string): void {
      origins.delete(origin);
    },
  };
}
