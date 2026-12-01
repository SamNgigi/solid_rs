/**
 * Stand-in for HTTP calls to the Axum API until it exists: every request
 * waits a little, then either runs or fails with a queued error. Each
 * slice's (or entity's) `api.ts` makes its own instance.
 *
 * ```ts
 * const backend = createFakeBackend();
 * const list = () => backend.request(() => table);
 *
 * // in a test
 * backend.settings.delay = 20;
 * backend.failNext("Network down");
 * ```
 */
export function createFakeBackend(options: { delay?: number } = {}) {
  const settings = { delay: options.delay ?? 400 };
  let failures: string[] = [];

  return {
    /** Mutable so tests can shorten the wait. */
    settings,

    /** Make the next request reject with this message. Queue several for several requests. */
    failNext(message = "The server didn't accept the change.") {
      failures.push(message);
    },

    /** Drop any queued failures (for test cleanup). */
    reset() {
      failures = [];
    },

    /**
     * Wait, then run `handler` (the "server side") and return a copy of its
     * result, so callers never share objects with the fake server's data.
     * A queued failure rejects before the handler runs, so it changes nothing.
     */
    async request<T>(handler: () => T): Promise<T> {
      await new Promise((resolve) => setTimeout(resolve, settings.delay));
      const failure = failures.shift();
      if (failure !== undefined) throw new Error(failure);
      return structuredClone(handler());
    },
  };
}

export type FakeBackend = ReturnType<typeof createFakeBackend>;
