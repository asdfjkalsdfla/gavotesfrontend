import { useSyncExternalStore } from "react";

const subscribeNoop = () => () => {};

/** Returns false during SSR and the initial client hydration pass, then true after hydration. */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}
