import { queryOptions, useQuery } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { createIsomorphicFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { DEFAULT_RESULTS_RACE_CURRENT_ID, DEFAULT_RESULTS_RACE_PREVIOUS_ID } from "@/config/defaults";
import electionsData from "@/data/elections.json";
import { useIsHydrated } from "@/hooks/useIsHydrated";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import { combineElectionData, type RawDataRow } from "@/lib/electionResults/combineElectionData";
import type { Election, ElectionRace } from "@/lib/electionResults/types";
import type { DisplayType } from "@/lib/routes";
import { buildDataMetaDescription } from "@/lib/seo";

const EMPTY_COMBINED_DATA = new Map<string, CombinedElectionRow>();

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
  countyFilter?: string | null;
  allowSsrPrecincts?: boolean;
}

export const buildApiUrl = (category: string, prefix: string, name: string, level: string, countyFilter?: string | null): string | null => {
  if (!name) return null;
  if (level === "precinct" && countyFilter) {
    return `${import.meta.env.VITE_API_URL_BASE}static/${category}/byCounty/${prefix}-${name}-precinct-${encodeURIComponent(countyFilter)}.json`;
  }
  return `${import.meta.env.VITE_API_URL_BASE}static/${category}/${prefix}-${name}-${level}.json`;
};

export const buildDemographicsUrl = (level: string, countyFilter?: string | null): string => {
  if (level === "precinct" && countyFilter) {
    return `${import.meta.env.VITE_API_URL_BASE}static/demographics/byCounty/demographics-precinct-2024-${encodeURIComponent(countyFilter)}.json`;
  }
  return `${import.meta.env.VITE_API_URL_BASE}static/demographics/demographics-${level}-2024.json`;
};

// Derives the statewide precinct URL from a per-county slice URL (e.g. .../byCounty/foo-precinct-FULTON.json -> .../foo-precinct.json)
function getStatewideFallbackUrl(url: string): string | null {
  const match = url.match(/^(.*\/)byCounty\/(.+-precinct(?:-\d{4})?)-[^/]+\.json$/);
  return match ? `${match[1]}${match[2]}.json` : null;
}

async function fetchJsonOrNull(url: string, description: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) {
    if (response.status === 404) {
      console.warn(`Data file not available for ${description} (${url}). Skipping.`);
      return null;
    }
    console.error(`ERROR loading ${description} from ${url}: ${response.statusText}`);
    throw new Error(`Failed to load ${description}: ${response.statusText}`);
  }
  return response.json();
}

const fetchDataIsomorphic = createIsomorphicFn()
  .client(async (url: string, description: string): Promise<unknown> => {
    const fallbackUrl = getStatewideFallbackUrl(url);
    if (!fallbackUrl) return fetchJsonOrNull(url, description);

    const response = await fetch(url);
    // If a per-county slice isn't deployed yet (404 or S3 OAC 403), fall back to the statewide precinct JSON
    if (response.status === 404 || response.status === 403) {
      return fetchJsonOrNull(fallbackUrl, description);
    }
    if (!response.ok) {
      console.error(`ERROR loading ${description} from ${url}: ${response.statusText}`);
      throw new Error(`Failed to load ${description}: ${response.statusText}`);
    }
    return response.json();
  })
  .server(async (url: string, description: string): Promise<unknown> => {
    const { readStaticDataFileOnServer } = await import("@/lib/serverStaticData");
    const result = await readStaticDataFileOnServer(url, description);
    if (result === null) {
      const fallbackUrl = getStatewideFallbackUrl(url);
      if (fallbackUrl) return readStaticDataFileOnServer(fallbackUrl, description);
    }
    return result;
  });

const fetchData = async <T = unknown>(url: string, description: string): Promise<T | null> => {
  if (!url) return null;
  return (await fetchDataIsomorphic(url, description)) as T | null;
};

const sharedQueryConfig = {
  staleTime: 5 * 60 * 1000,
  gcTime: 10 * 60 * 1000,
  retry: (failureCount: number, error: Error) => {
    if (error instanceof Error && error.message.includes("404")) return false;
    return failureCount < 2;
  },
};

export const dataFileQueryOptions = <T = RawDataRow[]>(url: string | null, description: string, enabled = true) =>
  queryOptions({
    queryKey: ["dataFile", url],
    queryFn: () => (url ? fetchData<T | null>(url, description) : null),
    enabled: enabled && !!url,
    ...sharedQueryConfig,
  });

export const countySliceQueryOptions = (url: string | null, county: string, description: string, enabled = true) =>
  queryOptions({
    queryKey: ["dataFileCountySlice", url, county],
    queryFn: async (): Promise<RawDataRow[] | null> => {
      if (!url) return null;
      const rows = await fetchData<RawDataRow[] | null>(url, description);
      return Array.isArray(rows) ? rows.filter((row) => row.county === county) : null;
    },
    enabled: enabled && !!url && !!county,
    ...sharedQueryConfig,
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
  ...(includeDemographics ? ([[buildDemographicsUrl(level), "Demographics"]] as Array<[string | null, string]>) : []),
];

export const prefetchElectionLevelData = (queryClient: QueryClient, params: ElectionLevelPrefetchParams) => {
  for (const [url, description] of getElectionLevelFiles(params)) {
    if (url) void queryClient.prefetchQuery(dataFileQueryOptions<RawDataRow[]>(url, description));
  }
};

export const ensureElectionLevelData = async (queryClient: QueryClient, params: ElectionLevelPrefetchParams) => {
  await Promise.all(
    getElectionLevelFiles(params).map(([url, description]) =>
      url ? queryClient.ensureQueryData(dataFileQueryOptions<RawDataRow[]>(url, description)).catch(() => null) : Promise.resolve(null),
    ),
  );
};

// Dehydrates only a single county's row during SSR so county pages don't inline all 159 counties
export const ensureCountySliceData = async (queryClient: QueryClient, params: Omit<ElectionLevelPrefetchParams, "level"> & { county: string }) => {
  const { county, ...rest } = params;
  await Promise.all(
    getElectionLevelFiles({ ...rest, level: "county" }).map(([url, description]) =>
      url ? queryClient.ensureQueryData(countySliceQueryOptions(url, county, description)).catch(() => null) : Promise.resolve(null),
    ),
  );
};

// Dehydrates a single county's lightweight byCounty/ precinct JSONs during SSR for county table & scatter pages
export const ensurePrecinctCountyData = async (queryClient: QueryClient, params: Omit<ElectionLevelPrefetchParams, "level"> & { county: string }) => {
  const { county, resultsCurrentName, resultsBaseName, includeDemographics = true } = params;
  const files: Array<[string | null, string]> = [
    [buildApiUrl("electionResults", "electionResultsSummary", resultsCurrentName, "precinct", county), "Election Results Current"],
    [resultsBaseName ? buildApiUrl("electionResults", "electionResultsSummary", resultsBaseName, "precinct", county) : null, "Election Result Base"],
    ...(includeDemographics ? ([[buildDemographicsUrl("precinct", county), "Demographics"]] as Array<[string | null, string]>) : []),
  ];
  await Promise.all(
    files.map(([url, description]) =>
      url ? queryClient.ensureQueryData(dataFileQueryOptions<RawDataRow[]>(url, description)).catch(() => null) : Promise.resolve(null),
    ),
  );
};

function resolveElectionRace(raceId: string): ElectionRace | undefined {
  const [electionName, raceName] = raceId.split("||");
  if (!electionName || !raceName) return undefined;
  const election = (electionsData as Election[]).find((e) => e.name === electionName);
  const race = election?.races.find((r) => r.name === raceName);
  if (!election || !race) return undefined;
  return { name: race.name, republican: race.republican, democratic: race.democratic, election };
}

// Computes a data-driven <meta name="description"> during SSR/prerendering from the cached state or county slice
export const loadRouteMetaDescription = async (
  queryClient: QueryClient,
  {
    county,
    displayType,
    resultsCurrentRaceId = DEFAULT_RESULTS_RACE_CURRENT_ID,
    resultsPreviousRaceId = DEFAULT_RESULTS_RACE_PREVIOUS_ID,
  }: {
    county?: string | null;
    displayType: DisplayType;
    resultsCurrentRaceId?: string;
    resultsPreviousRaceId?: string;
  },
): Promise<string | undefined> => {
  if (typeof window !== "undefined") return undefined;

  const currentRace = resolveElectionRace(resultsCurrentRaceId);
  const previousRace = resolveElectionRace(resultsPreviousRaceId);
  if (!currentRace?.election) return undefined;

  const level = county ? "county" : "state";
  const curUrl = buildApiUrl("electionResults", "electionResultsSummary", currentRace.election.name, level);
  const prevUrl = previousRace?.election ? buildApiUrl("electionResults", "electionResultsSummary", previousRace.election.name, level) : null;
  const demoUrl = buildDemographicsUrl(level);

  const loadRows = (url: string | null, description: string) => {
    if (!url) return Promise.resolve<RawDataRow[] | null>(null);
    return county
      ? queryClient.ensureQueryData(countySliceQueryOptions(url, county, description)).catch(() => null)
      : queryClient.ensureQueryData(dataFileQueryOptions<RawDataRow[]>(url, description)).catch(() => null);
  };

  const [curRows, prevRows, demoRows] = await Promise.all([
    loadRows(curUrl, "Election Results Current"),
    loadRows(prevUrl, "Election Result Base"),
    loadRows(demoUrl, "Demographics"),
  ]);

  const combined = combineElectionData({
    electionResultsCurrentJSON: curRows,
    electionResultBaseJSON: prevRows,
    demographicsJSON: demoRows,
    isCountyLevel: Boolean(county),
    resultsElectionRaceCurrent: currentRace,
    resultsElectionRacePrevious: previousRace ?? null,
  });

  const row = county ? combined.get(county) : combined.values().next().value;
  return buildDataMetaDescription({ row, currentRace, previousRace, county, displayType });
};

const useDataFile = (url: string | null, description: string, enabled: boolean, ssrCountySlice: string | null) =>
  useQuery(ssrCountySlice ? countySliceQueryOptions(url, ssrCountySlice, description, enabled) : dataFileQueryOptions<RawDataRow[]>(url, description, enabled));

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
  countyFilter = null,
  allowSsrPrecincts = false,
}: UseElectionDataOptions) => {
  const isHydrated = useIsHydrated();
  const ssrCountySlice = level === "county" && countyFilter && !isHydrated ? countyFilter : null;
  const precinctCounty = level === "precinct" ? countyFilter : null;
  const effectiveEnabled = enabled && (level !== "precinct" || isHydrated || (allowSsrPrecincts && Boolean(countyFilter)));
  const loadAbsentee = effectiveEnabled && includeAbsentee && isHydrated;

  const absenteeCurrentUrl = loadAbsentee ? buildApiUrl("absentee", "absenteeSummary", absenteeElectionCurrent?.name || "", level, precinctCounty) : null;
  const absenteeBaseUrl = loadAbsentee ? buildApiUrl("absentee", "absenteeSummary", absenteeElectionBase?.name || "", level, precinctCounty) : null;
  const resultsCurrentUrl = buildApiUrl("electionResults", "electionResultsSummary", resultsElectionRaceCurrent?.election?.name || "", level, precinctCounty);
  const resultsBaseUrl = resultsElectionRacePrevious
    ? buildApiUrl("electionResults", "electionResultsSummary", resultsElectionRacePrevious.election?.name || "", level, precinctCounty)
    : null;
  const demographicsUrl = includeDemographics ? buildDemographicsUrl(level, precinctCounty) : null;

  const absenteeCurrentQuery = useDataFile(absenteeCurrentUrl, "Absentee Current", loadAbsentee, ssrCountySlice);
  const absenteeBaseQuery = useDataFile(absenteeBaseUrl, "Absentee Base", loadAbsentee, ssrCountySlice);
  const resultsCurrentQuery = useDataFile(resultsCurrentUrl, "Election Results Current", effectiveEnabled, ssrCountySlice);
  const resultsBaseQuery = useDataFile(resultsBaseUrl, "Election Result Base", effectiveEnabled && !!resultsBaseUrl, ssrCountySlice);
  const demographicsQuery = useDataFile(demographicsUrl, "Demographics", effectiveEnabled && !!demographicsUrl, ssrCountySlice);

  const [retainedData, setRetainedData] = useState<Map<string, CombinedElectionRow> | null>(null);
  const [prevLevel, setPrevLevel] = useState(level);

  if (prevLevel !== level) {
    setPrevLevel(level);
    if (retainedData !== null) setRetainedData(null);
  }

  // Hold previous complete dataset while any active query is still loading (prevents colorless flashes)
  const hasPendingActiveQuery =
    effectiveEnabled &&
    ((!!absenteeCurrentUrl && absenteeCurrentQuery.isLoading) ||
      (!!absenteeBaseUrl && absenteeBaseQuery.isLoading) ||
      (!!resultsCurrentUrl && resultsCurrentQuery.isLoading) ||
      (!!resultsBaseUrl && resultsBaseQuery.isLoading) ||
      (!!demographicsUrl && demographicsQuery.isLoading));

  const shouldHoldPreviousData = hasPendingActiveQuery && retainedData !== null && retainedData.size > 0;
  const isLoading = effectiveEnabled && ((!!absenteeCurrentUrl && absenteeCurrentQuery.isLoading) || (!!resultsCurrentUrl && resultsCurrentQuery.isLoading));
  const isError = effectiveEnabled && (absenteeCurrentQuery.isError || resultsCurrentQuery.isError);
  const error = absenteeCurrentQuery.error || resultsCurrentQuery.error || demographicsQuery.error || null;

  const freshData = useMemo((): Map<string, CombinedElectionRow> | null => {
    if (!effectiveEnabled || shouldHoldPreviousData) return null;
    return combineElectionData({
      absenteeCurrentJSON: absenteeCurrentQuery.data,
      absenteeBaseJSON: absenteeBaseQuery.data,
      electionResultsCurrentJSON: resultsCurrentQuery.data,
      electionResultBaseJSON: resultsBaseQuery.data,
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
    resultsCurrentQuery.data,
    resultsBaseQuery.data,
    demographicsQuery.data,
    isCountyLevel,
    resultsElectionRaceCurrent,
    resultsElectionRacePrevious,
    targetDaysOut,
  ]);

  if (effectiveEnabled && !hasPendingActiveQuery && freshData !== null && freshData !== retainedData) {
    setRetainedData(freshData);
  }

  return {
    data: !effectiveEnabled ? EMPTY_COMBINED_DATA : shouldHoldPreviousData ? retainedData : (freshData ?? EMPTY_COMBINED_DATA),
    isLoading,
    isError,
    error,
  };
};
