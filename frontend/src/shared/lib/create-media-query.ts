import { createSignal, onSettled, type Accessor } from "solid-js";

type Options = {
  /** Value when there is no window (server render). */
  fallback?: boolean;
  /** Runs after the match flips; write other signals here, not in a memo. */
  onChange?: (matches: boolean) => void;
};

/**
 * Reactive `matchMedia`. On the client the first read is already correct,
 * so nothing renders with a wrong value before the first settle.
 */
export function createMediaQuery(query: string, options: Options = {}): Accessor<boolean> {
  const mq = typeof window === "undefined" ? undefined : window.matchMedia(query);
  const [matches, setMatches] = createSignal(mq?.matches ?? options.fallback ?? false);

  onSettled(() => {
    if (!mq) return;
    const listener = (e: MediaQueryListEvent) => {
      setMatches(e.matches);
      options.onChange?.(e.matches);
    };
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  });

  return matches;
}
