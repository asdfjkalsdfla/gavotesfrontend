import { lazy, Suspense } from "react";
import { ClientOnly } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { useUpdateActiveHover, useVoterSelectionContext } from "@/context/VoterSelectionContext";
import { geoJSONQueryOptions, getGeoJSONFile } from "@/hooks/useGeoJSON";

const VotesMap = lazy(() => import("@/views/VotesMap"));
const VotesScatterPlot = lazy(() => import("@/views/VotesScatter"));
const VotesTable = lazy(() => import("@/views/VotesTable"));

const mapFallback = <div className="flex h-full w-full items-center justify-center text-sm text-slate-600">Loading map...</div>;

export function prefetchMapGeoJSON(queryClient: QueryClient, countyFilter: string | null, level?: string) {
  if (typeof window === "undefined") return;
  const isCountyLevel = countyFilter ? false : level ? level === "county" : true;
  void queryClient.prefetchQuery(geoJSONQueryOptions(getGeoJSONFile(countyFilter, isCountyLevel)));
}

export function MapsRouteView({ countyFilter = null, initialZoom = 6.7 }: { countyFilter?: string | null; initialZoom?: number }) {
  const selectionProps = useVoterSelectionContext();
  const updateActiveHover = useUpdateActiveHover();
  return (
    <ClientOnly fallback={mapFallback}>
      <Suspense fallback={mapFallback}>
        <VotesMap {...selectionProps} updateActiveHover={updateActiveHover} countyFilter={countyFilter} initialZoom={initialZoom} />
      </Suspense>
    </ClientOnly>
  );
}

export function ScatterRouteView() {
  const { isCountyLevel, updateActiveSelection } = useVoterSelectionContext();
  const updateActiveHover = useUpdateActiveHover();
  return (
    <Suspense fallback={<div className="p-4">Loading chart...</div>}>
      <VotesScatterPlot isCountyLevel={isCountyLevel} updateActiveHover={updateActiveHover} updateActiveSelection={updateActiveSelection} />
    </Suspense>
  );
}

export function TableRouteView({ countyFilter = null }: { countyFilter?: string | null }) {
  const { isCountyLevel, updateIsCountyLevel, updateActiveSelection } = useVoterSelectionContext();
  return (
    <Suspense fallback={<div className="p-4">Loading table...</div>}>
      <VotesTable
        isCountyLevel={isCountyLevel}
        countyFilter={countyFilter}
        updateIsCountyLevel={updateIsCountyLevel}
        updateActiveSelection={updateActiveSelection}
      />
    </Suspense>
  );
}
