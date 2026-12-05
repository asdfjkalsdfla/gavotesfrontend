import { createContext, useContext, useMemo, useState } from "react";
import { useSearch } from "@tanstack/react-router";
import {
  DEFAULT_ABSENTEE_BASE_ELECTION,
  DEFAULT_CURRENT_ELECTION,
  DEFAULT_RESULTS_RACE_CURRENT_ID,
  DEFAULT_RESULTS_RACE_PREVIOUS_ID,
} from "@/config/defaults";

interface ElectionSelection {
  absenteeElectionBaseID: string;
  updateAbsenteeElectionBaseID: React.Dispatch<React.SetStateAction<string>>;
  absenteeElectionCurrentID: string;
  updateAbsenteeElectionCurrentID: React.Dispatch<React.SetStateAction<string>>;
  resultsElectionRaceCurrentID: string;
  updateResultsElectionRaceCurrentID: React.Dispatch<React.SetStateAction<string>>;
  resultsElectionRacePerviousID: string;
  updateResultsElectionRacePerviousID: React.Dispatch<React.SetStateAction<string>>;
}

export const ElectionSelectionContext = createContext<ElectionSelection | undefined>(undefined);

interface IProps {
  children: React.ReactNode;
}

export function ElectionSelectionContextProvider({ children }: IProps) {
  const search = useSearch({ strict: false });

  // ************************************************
  // Pull the initial values from the URL params
  // ************************************************
  // races
  const resultsElectionRaceCurrentIDParam: string | undefined = search?.resultsElectionRaceCurrentID;
  const resultsElectionRaceCurrentIDInitial: string = resultsElectionRaceCurrentIDParam || DEFAULT_RESULTS_RACE_CURRENT_ID;
  const resultsElectionRacePerviousIDParam: string | undefined = search?.resultsElectionRacePerviousID;
  const resultsElectionRacePerviousIDInitial: string = resultsElectionRacePerviousIDParam || DEFAULT_RESULTS_RACE_PREVIOUS_ID;

  const [absenteeElectionCurrentID, updateAbsenteeElectionCurrentID] = useState<string>(DEFAULT_CURRENT_ELECTION);
  const absenteeElectionBaseIDParam: string | undefined = search?.absenteeElectionBaseID;
  const [absenteeElectionBaseID, updateAbsenteeElectionBaseID] = useState<string>(absenteeElectionBaseIDParam || DEFAULT_ABSENTEE_BASE_ELECTION);
  const [resultsElectionRaceCurrentID, updateResultsElectionRaceCurrentID] = useState<string>(resultsElectionRaceCurrentIDInitial);
  const [resultsElectionRacePerviousID, updateResultsElectionRacePerviousID] = useState<string>(resultsElectionRacePerviousIDInitial);

  const contextValue = useMemo(() => {
    const value: ElectionSelection = {
      absenteeElectionCurrentID,
      updateAbsenteeElectionCurrentID,
      absenteeElectionBaseID,
      updateAbsenteeElectionBaseID,
      resultsElectionRaceCurrentID,
      updateResultsElectionRaceCurrentID,
      resultsElectionRacePerviousID,
      updateResultsElectionRacePerviousID,
    };
    return value;
  }, [absenteeElectionCurrentID, absenteeElectionBaseID, resultsElectionRaceCurrentID, resultsElectionRacePerviousID]);

  return <ElectionSelectionContext.Provider value={contextValue}>{children}</ElectionSelectionContext.Provider>;
}

export function useElectionSelection(): ElectionSelection {
  const context = useContext(ElectionSelectionContext);
  if (!context) {
    throw new Error("useElectionSelection must be used within an ElectionSelectionContextProvider");
  }
  return context;
}
