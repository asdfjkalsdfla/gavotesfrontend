import { queryOptions, useQuery } from "@tanstack/react-query";
import type { GeoJSONFeatureCollection } from "@/views/VotesMap/types";

const fetchGeoJSON = async (geoJSONFile: string): Promise<GeoJSONFeatureCollection> => {
  const response = await fetch(`${import.meta.env.VITE_API_URL_BASE}${geoJSONFile}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch GeoJSON file: ${response.status} ${response.statusText}`);
  }
  return response.json();
};

export const getGeoJSONFile = (countyFilter: string | null | undefined, isCountyLevel: boolean): string => {
  if (countyFilter) return `static/shapeFiles/GA_precincts_2022_${countyFilter}_simple.json`;
  return isCountyLevel ? "static/shapeFiles/GA_counties_simple.json" : "static/shapeFiles/GA_precincts_simple_2022.json";
};

export const geoJSONQueryOptions = (geoJSONFile: string) =>
  queryOptions({
    queryKey: ["geoJSON", geoJSONFile],
    queryFn: () => fetchGeoJSON(geoJSONFile),
    enabled: !!geoJSONFile,
    staleTime: 30 * 60 * 1000, // 30 minutes - GeoJSON files don't change often
    gcTime: 60 * 60 * 1000, // 1 hour
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

export const useGeoJSON = (geoJSONFile: string) => {
  return useQuery(geoJSONQueryOptions(geoJSONFile));
};
