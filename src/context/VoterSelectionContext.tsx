import type React from "react";
import { createContext, startTransition, useContext, useState, useSyncExternalStore } from "react";

export interface VoterSelectionContextType {
  isCountyLevel: boolean;
  activeSelection: string | null;
  userHasSetLevel: boolean;
  updateActiveSelection: (selection: string | null) => void;
  updateIsCountyLevel: (isCounty: boolean) => void;
  updateUserHasSetLevel: (hasSet: boolean) => void;
}

interface HoverStore {
  getSnapshot: () => string | null;
  subscribe: (listener: () => void) => () => void;
  setHover: (hover: string | null) => void;
}

function createHoverStore(initialValue: string | null = null, onHoverChange?: (hover: string | null) => void): HoverStore {
  let current = initialValue;
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setHover: (next) => {
      if (current === next) return;
      current = next;
      onHoverChange?.(next);
      // Schedule sidebar summary updates as a non-blocking transition so map hover stays responsive
      startTransition(() => {
        for (const listener of listeners) {
          listener();
        }
      });
    },
  };
}

export const VoterSelectionContext = createContext<VoterSelectionContextType | null>(null);
// Stable store reference so hover updates never change React Context above <DeckGL>
const VoterHoverStoreContext = createContext<HoverStore | null>(null);

export function useVoterSelectionContext(): VoterSelectionContextType {
  const context = useContext(VoterSelectionContext);
  if (!context) {
    throw new Error("useVoterSelectionContext must be used within a VoterSelectionProvider");
  }
  return context;
}

export function useActiveHover(): string | null {
  const store = useContext(VoterHoverStoreContext);
  if (!store) {
    throw new Error("useActiveHover must be used within a VoterSelectionProvider");
  }
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

export function useUpdateActiveHover(): (hover: string | null) => void {
  const store = useContext(VoterHoverStoreContext);
  if (!store) {
    throw new Error("useUpdateActiveHover must be used within a VoterSelectionProvider");
  }
  return store.setHover;
}

interface VoterSelectionProviderProps {
  children: React.ReactNode;
  value: VoterSelectionContextType;
  activeHover?: string | null;
  updateActiveHover?: (hover: string | null) => void;
}

export function VoterSelectionProvider({ children, value, activeHover = null, updateActiveHover }: VoterSelectionProviderProps) {
  const [hoverStore] = useState(() => createHoverStore(activeHover, updateActiveHover));

  return (
    <VoterSelectionContext.Provider value={value}>
      <VoterHoverStoreContext.Provider value={hoverStore}>{children}</VoterHoverStoreContext.Provider>
    </VoterSelectionContext.Provider>
  );
}
