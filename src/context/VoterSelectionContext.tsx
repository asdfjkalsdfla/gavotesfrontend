import type React from "react";
import { createContext, useContext } from "react";

export interface VoterSelectionContextType {
  isCountyLevel: boolean;
  activeSelection: string | null;
  userHasSetLevel: boolean;
  updateActiveSelection: (selection: string | null) => void;
  updateIsCountyLevel: (isCounty: boolean) => void;
  updateUserHasSetLevel: (hasSet: boolean) => void;
}

export const VoterSelectionContext = createContext<VoterSelectionContextType | null>(null);
const VoterHoverStateContext = createContext<string | null>(null);
const VoterHoverDispatchContext = createContext<((hover: string | null) => void) | null>(null);

export function useVoterSelectionContext(): VoterSelectionContextType {
  const context = useContext(VoterSelectionContext);
  if (!context) {
    throw new Error("useVoterSelectionContext must be used within a VoterSelectionProvider");
  }
  return context;
}

export function useActiveHover(): string | null {
  return useContext(VoterHoverStateContext);
}

export function useUpdateActiveHover(): (hover: string | null) => void {
  const dispatch = useContext(VoterHoverDispatchContext);
  if (!dispatch) {
    throw new Error("useUpdateActiveHover must be used within a VoterSelectionProvider");
  }
  return dispatch;
}

interface VoterSelectionProviderProps {
  children: React.ReactNode;
  value: VoterSelectionContextType;
  activeHover: string | null;
  updateActiveHover: (hover: string | null) => void;
}

export function VoterSelectionProvider({ children, value, activeHover, updateActiveHover }: VoterSelectionProviderProps) {
  return (
    <VoterSelectionContext.Provider value={value}>
      <VoterHoverDispatchContext.Provider value={updateActiveHover}>
        <VoterHoverStateContext.Provider value={activeHover}>{children}</VoterHoverStateContext.Provider>
      </VoterHoverDispatchContext.Provider>
    </VoterSelectionContext.Provider>
  );
}
