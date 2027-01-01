import { queryOptions, useQuery } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { createIsomorphicFn } from "@tanstack/react-start";
import { useMemo, useState, useSyncExternalStore } from "react";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import { combineElectionData, type RawDataRow } from "@/lib/electionResults/combineElectionData";
import type { Election, ElectionRace } from "@/lib/electionResults/types";

const EMPTY_COMBINED_DATA = new Map<string, CombinedElectionRow>();
const subscribeNoop = () => () => {};

export type ElectionDataLevel = "state" | "county" | "precinct";

export interface UseElectionDataOptions {
  absenteeElectionCurrent: Election | null;
  absenteeElectionBase: Election | null;
  resultsElectionRaceCurrent: ElectionRace | null;
  resultsElectionRacePrevious: ElectionRace | null;
  level: ElectionDataLevel;
  isCountyLevel: boolean;
  enabled?: boolean;
  targetDaysOut?: number;
  includeDemographics?: boolean;
  includeAbsentee?: boolean;
}

// Helper function to build API URLs
export const buildApiUrl = (category: string, prefix: string, name: string, level: string): string | null => {
  if (!name) return null;
  return `${import.meta.env.VITE_API_URL_BASE}static/${category}/${prefix}-${name}-${level}.json`;
};

const fetchDataIsomorphic = createIsomorphicFn()
  .client(async (url: string, description: string): Promise<unknown> => {
    const response = await fetch(url);
    if (!response.ok) {
      // If a dataset (such as future election results) is not yet available, handle gracefully
      if (response.status === 404) {
        console.warn(`Data file not available for ${description} (${url}). Skipping.`);
        return null;
      }
      console.error(`ERROR loading ${description} from ${url}: ${response.statusText}`);
      throw new Error(`Failed to load ${description}: ${response.statusText}`);
    }
    return response.json();
  })
  .server(async (url: string, description: string): Promise<unknown> => {
    const { readStaticDataFileOnServer } = await import("@/lib/serverStaticData");
    return readStaticDataFileOnServer(url, description);
  });

// Helper function to fetch data with graceful 404 handling
const fetchData = async <T = unknown>(url: string, description: string): Promise<T | null> => {
  if (!url) return null;
  return (await fetchDataIsomorphic(url, description)) as T | null;
};

export const dataFileQueryOptions = <T = RawDataRow[]>(url: string | null, description: string, enabled = true) =>
  queryOptions({
    queryKey: ["dataFile", url],
    queryFn: () => {
      if (!url) return null;
      return fetchData<T | null>(url, description);
    },
    enabled: enabled && !!url,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    retry: (failureCount, error) => {
      if (error instanceof Error && error.message.includes("404")) return false;
      return failureCount < 2;
    },
  });

export interface ElectionLevelPrefetchParams {
  absenteeCurrentName: string;
  absenteeBaseName: string;
  resultsCurrentName: string;
  resultsBaseName: string | null;
  level: "state" | "county";
  includeAbsentee?: boolean;
  includeDemographics?: boolean;
}

const getElectionLevelFiles = ({
  absenteeCurrentName,
  absenteeBaseName,
  resultsCurrentName,
  resultsBaseName,
  level,
  includeAbsentee = true,
  includeDemographics = true,
}: ElectionLevelPrefetchParams): Array<[string | null, string]> => [
  ...(includeAbsentee
    ? ([
        [buildApiUrl("absentee", "absenteeSummary", absenteeCurrentName, level), "Absentee Current"],
        [buildApiUrl("absentee", "absenteeSummary", absenteeBaseName, level), "Absentee Base"],
      ] as Array<[string | null, string]>)
    : []),
  [buildApiUrl("electionResults", "electionResultsSummary", resultsCurrentName, level), "Election Results Current"],
  [resultsBaseName ? buildApiUrl("electionResults", "electionResultsSummary", resultsBaseName, level) : null, "Election Result Base"],
  ...(includeDemographics
    ? ([[`${import.meta.env.VITE_API_URL_BASE}static/demographics/demographics-${level}-2024.json`, "Demographics"]] as Array<[string | null, string]>)
    : []),
];

// Prefetch state and county election JSONs in parallel with route chunk loading
export const prefetchElectionLevelData = (queryClient: QueryClient, params: ElectionLevelPrefetchParams) => {
  for (const [url, description] of getElectionLevelFiles(params)) {
    if (url) {
      void queryClient.prefetchQuery(dataFileQueryOptions<RawDataRow[]>(url, description));
    }
  }
};

// Await state and county election JSONs during SSR/prerendering so initial HTML has real data
export const ensureElectionLevelData = async (queryClient: QueryClient, params: ElectionLevelPrefetchParams) => {
  await Promise.all(
    getElectionLevelFiles(params).map(([url, description]) => {
      if (!url) return Promise.resolve(null);
      return queryClient.ensureQueryData(dataFileQueryOptions<RawDataRow[]>(url, description)).catch(() => null);
    }),
  );
};

// Custom hook for fetching a single data file
const useDataFile = <T = RawDataRow[]>(url: string | null, description: string, enabled = true) => {
  return useQuery(dataFileQueryOptions<T>(url, description, enabled));
};

// Custom hook for fetching and combining election data
export const useElectionData = ({
  absenteeElectionCurrent,
  absenteeElectionBase,
  resultsElectionRaceCurrent,
  resultsElectionRacePrevious,
  level,
  isCountyLevel,
  enabled = true,
  targetDaysOut,
  includeDemographics = true,
  includeAbsentee = true,
}: UseElectionDataOptions) => {
  // Gate client-only datasets (precinct JSONs and heavy daily absentee JSONs) on
  // useSyncExternalStore hydration so SSR and initial client hydration match cleanly.
  const isHydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const effectiveIncludeAbsentee = includeAbsentee && isHydrated;
  const absenteeCurrentFileLocation = effectiveIncludeAbsentee ? buildApiUrl("absentee", "absenteeSummary", absenteeElectionCurrent?.name || "", level) : null;
  const absenteeBaseFileLocation = effectiveIncludeAbsentee ? buildApiUrl("absentee", "absenteeSummary", absenteeElectionBase?.name || "", level) : null;
  const electionResultsCurrentFileLocation = buildApiUrl("electionResults", "electionResultsSummary", resultsElectionRaceCurrent?.election?.name || "", level);
  const electionResultBaseFileLocation = resultsElectionRacePrevious
    ? buildApiUrl("electionResults", "electionResultsSummary", resultsElectionRacePrevious?.election?.name || "", level)
    : null;
  const demographicsFileLocation = !includeDemographics ? null : `${import.meta.env.VITE_API_URL_BASE}static/demographics/demographics-${level}-2024.json`;

  const effectiveEnabled = enabled && (level !== "precinct" || isHydrated);

  // Fetch all data files independently
  const absenteeCurrentQuery = useDataFile<RawDataRow[]>(absenteeCurrentFileLocation, "Absentee Current", effectiveEnabled);
  const absenteeBaseQuery = useDataFile<RawDataRow[]>(absenteeBaseFileLocation, "Absentee Base", effectiveEnabled);
  const electionResultsCurrentQuery = useDataFile<RawDataRow[]>(electionResultsCurrentFileLocation, "Election Results Current", effectiveEnabled);
  const electionResultBaseQuery = useDataFile<RawDataRow[]>(
    electionResultBaseFileLocation,
    "Election Result Base",
    effectiveEnabled && !!electionResultBaseFileLocation,
  );
  const demographicsQuery = useDataFile<RawDataRow[]>(demographicsFileLocation, "Demographics", effectiveEnabled && !!demographicsFileLocation);

  const [retainedData, setRetainedData] = useState<Map<string, CombinedElectionRow> | null>(null);
  const [prevLevel, setPrevLevel] = useState(level);

  if (prevLevel !== level) {
    setPrevLevel(level);
    if (retainedData !== null) {
      setRetainedData(null);
    }
  }

  // Critical loading: only consider active primary queries
  const isPrimaryAbsenteeLoading = !!absenteeCurrentFileLocation && absenteeCurrentQuery.isLoading;
  const isPrimaryResultsLoading = !!electionResultsCurrentFileLocation && electionResultsCurrentQuery.isLoading;
  const isLoading = effectiveEnabled && (isPrimaryAbsenteeLoading || isPrimaryResultsLoading);

  // Any enabled file query that does not have cached data yet (prevents intermediate
  // partial combines from flashing colorless/flat counties when switching elections)
  const hasPendingActiveQuery =
    effectiveEnabled &&
    ((!!absenteeCurrentFileLocation && absenteeCurrentQuery.isLoading) ||
      (!!absenteeBaseFileLocation && absenteeBaseQuery.isLoading) ||
      (!!electionResultsCurrentFileLocation && electionResultsCurrentQuery.isLoading) ||
      (!!electionResultBaseFileLocation && electionResultBaseQuery.isLoading) ||
      (!!demographicsFileLocation && demographicsQuery.isLoading));

  const shouldHoldPreviousData = hasPendingActiveQuery && retainedData !== null && retainedData.size > 0;

  const isError = effectiveEnabled && (absenteeCurrentQuery.isError || electionResultsCurrentQuery.isError);
  const error = absenteeCurrentQuery.error || electionResultsCurrentQuery.error || demographicsQuery.error || null;

  // Combine data once active queries settle (or progressively on initial load)
  const freshData = useMemo((): Map<string, CombinedElectionRow> | null => {
    if (!effectiveEnabled || shouldHoldPreviousData) return null;
    return combineElectionData({
      absenteeCurrentJSON: absenteeCurrentQuery.data,
      absenteeBaseJSON: absenteeBaseQuery.data,
      electionResultsCurrentJSON: electionResultsCurrentQuery.data,
      electionResultBaseJSON: electionResultBaseQuery.data,
      demographicsJSON: demographicsQuery.data,
      isCountyLevel,
      resultsElectionRaceCurrent,
      resultsElectionRacePrevious,
      targetDaysOut,
    });
  }, [
    effectiveEnabled,
    shouldHoldPreviousData,
    absenteeCurrentQuery.data,
    absenteeBaseQuery.data,
    electionResultsCurrentQuery.data,
    electionResultBaseQuery.data,
    demographicsQuery.data,
    isCountyLevel,
    resultsElectionRaceCurrent,
    resultsElectionRacePrevious,
    targetDaysOut,
  ]);

  if (effectiveEnabled && !hasPendingActiveQuery && freshData !== null && freshData !== retainedData) {
    setRetainedData(freshData);
  }

  const combinedData = !effectiveEnabled ? EMPTY_COMBINED_DATA : shouldHoldPreviousData ? retainedData : (freshData ?? EMPTY_COMBINED_DATA);

  return {
    data: combinedData,
    isLoading,
    isError,
    error,
  };
};
