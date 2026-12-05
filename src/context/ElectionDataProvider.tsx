import type { ReactNode } from "react";
import { createContext, useContext, useMemo } from "react";

import { useElectionSelection } from "./ElectionSelectionContext.tsx";
import { useElectionData as useElectionDataQuery } from "../hooks/useElectionData.ts";
import { useMapPreference } from "../views/VotesMap/PreferenceContext.tsx";
import { useScatterPreference } from "../views/VotesScatter/PreferenceContext.tsx";
import { useSummaryPreferences } from "../views/VotesSummary/PreferenceContext.tsx";
import type { Election, ElectionRace } from "../lib/electionResults/types.ts";
import type CombinedElectionRow from "../lib/electionResults/CombinedElectionRow.ts";

import elections from "@/elections.json";
import { ABSENTEE_METRICS, DEMOGRAPHIC_METRICS } from "@/config/metrics";

// Define the shape of our election data context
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
  isError: boolean;
  error: Error | null;
}

// Define props for the provider component
interface ElectionDataProviderProps {
  isCountyLevel: boolean;
  countyFilter?: string;
  displayType?: string;
  children: ReactNode;
}

export const ElectionDataContext = createContext<ElectionDataContextValue | null>(null);

const EMPTY_ELECTION_MAP = new Map<string, CombinedElectionRow>();
const EMPTY_ELECTION_ROW: CombinedElectionRow = { id: "", CTYNAME: "" };

export function ElectionDataProvider({ isCountyLevel, countyFilter, displayType, children }: ElectionDataProviderProps) {
  const { absenteeElectionBaseID, absenteeElectionCurrentID, resultsElectionRaceCurrentID, resultsElectionRacePerviousID } = useElectionSelection();
  const mapPrefs = useMapPreference();
  const scatterPrefs = useScatterPreference();
  const summaryPrefs = useSummaryPreferences();

  const includeDemographics =
    displayType === "table" ||
    Boolean(summaryPrefs?.showDemographics) ||
    (mapPrefs ? DEMOGRAPHIC_METRICS.has(mapPrefs.colorApproach) : false) ||
    (scatterPrefs
      ? DEMOGRAPHIC_METRICS.has(scatterPrefs.scatterXAxis) || DEMOGRAPHIC_METRICS.has(scatterPrefs.scatterYAxis)
      : false);

  const includeAbsentee =
    displayType === undefined ||
    displayType === "table" ||
    Boolean(summaryPrefs?.showAbsentee) ||
    (displayType === "scatter" &&
      Boolean(
        scatterPrefs &&
          (ABSENTEE_METRICS.has(scatterPrefs.scatterXAxis) || ABSENTEE_METRICS.has(scatterPrefs.scatterYAxis)),
      )) ||
    (displayType === "map" &&
      Boolean(
        mapPrefs &&
          (mapPrefs.elevationApproach !== "none" ||
            ABSENTEE_METRICS.has(mapPrefs.colorApproach) ||
            mapPrefs.turnoutFilter?.enabled),
      ));

  const absenteeElectionCurrent = useMemo(() => convertElectionIDToObject(absenteeElectionCurrentID), [absenteeElectionCurrentID]);
  const absenteeElectionBase = useMemo(() => convertElectionIDToObject(absenteeElectionBaseID), [absenteeElectionBaseID]);
  const resultsElectionRaceCurrent = useMemo(() => convertElectionRaceIDToObject(resultsElectionRaceCurrentID), [resultsElectionRaceCurrentID]);
  const resultsElectionRacePervious = useMemo(() => convertElectionRaceIDToObject(resultsElectionRacePerviousID), [resultsElectionRacePerviousID]);

  // Use TanStack Query hooks for data fetching
  const stateQuery = useElectionDataQuery({
    absenteeElectionCurrent: absenteeElectionCurrent || null,
    absenteeElectionBase: absenteeElectionBase || null,
    resultsElectionRaceCurrent: resultsElectionRaceCurrent || null,
    resultsElectionRacePrevious: resultsElectionRacePervious || null,
    level: "state",
    isCountyLevel: false,
    enabled: true,
    includeDemographics: false,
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
    resultsElectionRacePrevious: resultsElectionRacePervious || null,
    level: "county",
    isCountyLevel: true,
    enabled: true,
    targetDaysOut: statewideTargetDaysOut,
    includeDemographics,
    includeAbsentee,
  });

  const precinctQuery = useElectionDataQuery({
    absenteeElectionCurrent: absenteeElectionCurrent || null,
    absenteeElectionBase: absenteeElectionBase || null,
    resultsElectionRaceCurrent: resultsElectionRaceCurrent || null,
    resultsElectionRacePrevious: resultsElectionRacePervious || null,
    level: "precinct",
    isCountyLevel: false,
    enabled: !isCountyLevel,
    targetDaysOut: statewideTargetDaysOut,
    includeDemographics,
    includeAbsentee,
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
      previousElectionRace: resultsElectionRacePervious,
      elections: elections as Election[],
      statewideResults: statewideElectionData,
      locationResults: activeLocationResults,
      countyResults: countyElectionData,
      isLoading: stateQuery.isLoading || countyQuery.isLoading || locationQuery.isLoading,
      isError: stateQuery.isError || countyQuery.isError || locationQuery.isError,
      error: stateQuery.error || countyQuery.error || locationQuery.error,
    };
  }, [
    absenteeElectionCurrent,
    absenteeElectionBase,
    resultsElectionRaceCurrent,
    resultsElectionRacePervious,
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
  const race: ElectionRace = {
    name: raceData.name,
    republican: raceData.republican,
    democratic: raceData.democratic,
    election: election,
  };
  return race;
};

const convertElectionIDToObject = (electionID: string | undefined): Election | undefined => {
  return findElectionByName(electionID);
};
