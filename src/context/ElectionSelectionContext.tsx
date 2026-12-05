import { createContext, useContext, useMemo, useState } from "react";
import { DEFAULT_ABSENTEE_BASE_ELECTION, DEFAULT_CURRENT_ELECTION, DEFAULT_RESULTS_RACE_CURRENT_ID, DEFAULT_RESULTS_RACE_PREVIOUS_ID } from "@/config/defaults";
import { useSearchParamState } from "@/hooks/useSearchParamState";

interface ElectionSelection {
  absenteeElectionBaseID: string;
  updateAbsenteeElectionBaseID: React.Dispatch<React.SetStateAction<string>>;
  absenteeElectionCurrentID: string;
  updateAbsenteeElectionCurrentID: React.Dispatch<React.SetStateAction<string>>;
  resultsElectionRaceCurrentID: string;
  updateResultsElectionRaceCurrentID: React.Dispatch<React.SetStateAction<string>>;
  resultsElectionRacePreviousID: string;
  updateResultsElectionRacePreviousID: React.Dispatch<React.SetStateAction<string>>;
}

export const ElectionSelectionContext = createContext<ElectionSelection | undefined>(undefined);

interface IProps {
  children: React.ReactNode;
}

export function ElectionSelectionContextProvider({ children }: IProps) {
  const [absenteeElectionCurrentID, updateAbsenteeElectionCurrentID] = useState<string>(DEFAULT_CURRENT_ELECTION);
  const [absenteeElectionBaseID, updateAbsenteeElectionBaseID] = useSearchParamState("absenteeElectionBaseID", DEFAULT_ABSENTEE_BASE_ELECTION);
  const [resultsElectionRaceCurrentID, updateResultsElectionRaceCurrentID] = useSearchParamState(
    "resultsElectionRaceCurrentID",
    DEFAULT_RESULTS_RACE_CURRENT_ID,
  );
  const [resultsElectionRacePreviousID, updateResultsElectionRacePreviousID] = useSearchParamState(
    "resultsElectionRacePreviousID",
    DEFAULT_RESULTS_RACE_PREVIOUS_ID,
  );

  const contextValue = useMemo<ElectionSelection>(
    () => ({
      absenteeElectionCurrentID,
      updateAbsenteeElectionCurrentID,
      absenteeElectionBaseID,
      updateAbsenteeElectionBaseID,
      resultsElectionRaceCurrentID,
      updateResultsElectionRaceCurrentID,
      resultsElectionRacePreviousID,
      updateResultsElectionRacePreviousID,
    }),
    [
      absenteeElectionCurrentID,
      absenteeElectionBaseID,
      updateAbsenteeElectionBaseID,
      resultsElectionRaceCurrentID,
      updateResultsElectionRaceCurrentID,
      resultsElectionRacePreviousID,
      updateResultsElectionRacePreviousID,
    ],
  );

  return <ElectionSelectionContext.Provider value={contextValue}>{children}</ElectionSelectionContext.Provider>;
}

export function useElectionSelection(): ElectionSelection {
  const context = useContext(ElectionSelectionContext);
  if (!context) {
    throw new Error("useElectionSelection must be used within an ElectionSelectionContextProvider");
  }
  return context;
}
