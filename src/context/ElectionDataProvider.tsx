import type { ReactNode } from "react";
import { createContext, useContext, useMemo } from "react";

import { useElectionSelection } from "./ElectionSelectionContext.tsx";
import { useElectionData as useElectionDataQuery } from "@/hooks/useElectionData";
import type { Election, ElectionRace } from "@/lib/electionResults/types";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import elections from "@/data/elections.json";

interface ElectionDataContextValue {
  currentAbsenteeElection?: Election;
  baseAbsenteeElection?: Election;
  currentElectionRace?: ElectionRace;
  previousElectionRace?: ElectionRace;
  elections: Election[];
  statewideResults: CombinedElectionRow;
  locationResults: Map<string, CombinedElectionRow>;
  countyResults: Map<string, CombinedElectionRow>;
  isLoading: boolean;
  isSummaryLoading?: boolean;
  isError: boolean;
  error: Error | null;
}

interface ElectionDataProviderProps {
  isCountyLevel: boolean;
  countyFilter?: string | null;
  includeDemographics?: boolean;
  includeAbsentee?: boolean;
  allowSsrPrecincts?: boolean;
  enabled?: boolean;
  children: ReactNode;
}

export const ElectionDataContext = createContext<ElectionDataContextValue | null>(null);

const EMPTY_ELECTION_MAP = new Map<string, CombinedElectionRow>();
const EMPTY_ELECTION_ROW: CombinedElectionRow = { id: "", CTYNAME: "" };

export function ElectionDataProvider({
  isCountyLevel,
  countyFilter,
  includeDemographics = true,
  includeAbsentee = true,
  allowSsrPrecincts = false,
  enabled = true,
  children,
}: ElectionDataProviderProps) {
  const { absenteeElectionBaseID, absenteeElectionCurrentID, resultsElectionRaceCurrentID, resultsElectionRacePreviousID } = useElectionSelection();

  const absenteeElectionCurrent = useMemo(() => convertElectionIDToObject(absenteeElectionCurrentID), [absenteeElectionCurrentID]);
  const absenteeElectionBase = useMemo(() => convertElectionIDToObject(absenteeElectionBaseID), [absenteeElectionBaseID]);
  const resultsElectionRaceCurrent = useMemo(() => convertElectionRaceIDToObject(resultsElectionRaceCurrentID), [resultsElectionRaceCurrentID]);
  const resultsElectionRacePrevious = useMemo(() => convertElectionRaceIDToObject(resultsElectionRacePreviousID), [resultsElectionRacePreviousID]);

  // Use TanStack Query hooks for data fetching
  const stateQuery = useElectionDataQuery({
    absenteeElectionCurrent: absenteeElectionCurrent || null,
    absenteeElectionBase: absenteeElectionBase || null,
    resultsElectionRaceCurrent: resultsElectionRaceCurrent || null,
    resultsElectionRacePrevious: resultsElectionRacePrevious || null,
    level: "state",
    isCountyLevel: false,
    enabled,
    includeDemographics,
    includeAbsentee,
  });

  // Extract statewide data first to provide unified statewide target day to county/precinct comparisons
  const statewideElectionData: CombinedElectionRow = useMemo(() => {
    if (stateQuery.data instanceof Map && stateQuery.data.size > 0) {
      return stateQuery.data.values().next().value ?? EMPTY_ELECTION_ROW;
    }
    return EMPTY_ELECTION_ROW;
  }, [stateQuery.data]);

  const statewideTargetDaysOut = statewideElectionData?.absenteeCurrent?.latestDaysFromElection;

  const countyQuery = useElectionDataQuery({
    absenteeElectionCurrent: absenteeElectionCurrent || null,
    absenteeElectionBase: absenteeElectionBase || null,
    resultsElectionRaceCurrent: resultsElectionRaceCurrent || null,
    resultsElectionRacePrevious: resultsElectionRacePrevious || null,
    level: "county",
    isCountyLevel: true,
    enabled,
    targetDaysOut: statewideTargetDaysOut,
    includeDemographics,
    includeAbsentee,
    countyFilter,
  });

  const precinctQuery = useElectionDataQuery({
    absenteeElectionCurrent: absenteeElectionCurrent || null,
    absenteeElectionBase: absenteeElectionBase || null,
    resultsElectionRaceCurrent: resultsElectionRaceCurrent || null,
    resultsElectionRacePrevious: resultsElectionRacePrevious || null,
    level: "precinct",
    isCountyLevel: false,
    enabled: enabled && !isCountyLevel,
    targetDaysOut: statewideTargetDaysOut,
    includeDemographics,
    includeAbsentee,
    countyFilter,
    allowSsrPrecincts,
  });

  const locationQuery = isCountyLevel ? countyQuery : precinctQuery;

  const countyElectionData = countyQuery.data || EMPTY_ELECTION_MAP;
  const locationElectionData = locationQuery.data || EMPTY_ELECTION_MAP;

  const activeLocationResults = useMemo(() => {
    if (isCountyLevel || !countyFilter) return locationElectionData; // at county level, we don't filter or when using all precincts
    // filter the precincts
    const activeResults = new Map<string, CombinedElectionRow>();
    locationElectionData.forEach((value, key) => {
      if (value.CTYNAME === countyFilter) activeResults.set(key, value);
    });
    return activeResults;
  }, [isCountyLevel, countyFilter, locationElectionData]);

  const electionData: ElectionDataContextValue = useMemo(() => {
    return {
      currentAbsenteeElection: absenteeElectionCurrent,
      baseAbsenteeElection: absenteeElectionBase,
      currentElectionRace: resultsElectionRaceCurrent,
      previousElectionRace: resultsElectionRacePrevious,
      elections: elections as Election[],
      statewideResults: statewideElectionData,
      locationResults: activeLocationResults,
      countyResults: countyElectionData,
      isLoading: stateQuery.isLoading || countyQuery.isLoading || locationQuery.isLoading,
      isSummaryLoading: stateQuery.isLoading || countyQuery.isLoading,
      isError: stateQuery.isError || countyQuery.isError || locationQuery.isError,
      error: stateQuery.error || countyQuery.error || locationQuery.error,
    };
  }, [
    absenteeElectionCurrent,
    absenteeElectionBase,
    resultsElectionRaceCurrent,
    resultsElectionRacePrevious,
    statewideElectionData,
    activeLocationResults,
    countyElectionData,
    stateQuery.isLoading,
    countyQuery.isLoading,
    locationQuery.isLoading,
    stateQuery.isError,
    countyQuery.isError,
    locationQuery.isError,
    stateQuery.error,
    countyQuery.error,
    locationQuery.error,
  ]);

  return <ElectionDataContext.Provider value={electionData}>{children}</ElectionDataContext.Provider>;
}

export function useElectionData(): ElectionDataContextValue {
  const context = useContext(ElectionDataContext);
  if (!context) {
    throw new Error("useElectionData must be used within an ElectionDataProvider");
  }
  return context;
}

const findElectionByName = (electionID: string | undefined): Election | undefined => {
  if (!electionID) return undefined;
  const electionMatches = (elections as Election[]).filter((election) => election.name === electionID);
  return electionMatches.length === 1 ? electionMatches[0] : undefined;
};

const convertElectionRaceIDToObject = (electionRaceID: string | undefined): ElectionRace | undefined => {
  if (!electionRaceID || !electionRaceID.includes("||")) return undefined;
  const [electionID, raceID] = electionRaceID.split("||");
  if (!electionID || !raceID) return undefined;

  const election = findElectionByName(electionID);
  if (!election) return undefined;

  const raceMatches = election.races.filter((race) => race.name === raceID);
  if (raceMatches.length !== 1) return undefined;

  const raceData = raceMatches[0];
  return {
    name: raceData.name,
    republican: raceData.republican,
    democratic: raceData.democratic,
    election,
  };
};

const convertElectionIDToObject = (electionID: string | undefined): Election | undefined => {
  return findElectionByName(electionID);
};
