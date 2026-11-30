import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useVoterSelectionContext } from "../context/VoterSelectionContext";
import { geoJSONQueryOptions, getGeoJSONFile } from "../hooks/useGeoJSON.js";

const VotesMap = lazy(() => import("../views/VotesMap/index.jsx"));

const mapFallback = (
  <div style={{ height: "100%", width: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#475569", fontSize: 14 }}>
    Loading map...
  </div>
);

// Wrapper component that gets props from context
function MapsPageWrapper() {
  const pageProps = useVoterSelectionContext();
  return (
    <Suspense fallback={mapFallback}>
      <VotesMap {...pageProps} countyFilter={null} initialZoom={6.7} />
    </Suspense>
  );
}

export const Route = createFileRoute("/maps")({
  loaderDeps: ({ search }) => ({ level: search && "level" in search ? search.level : undefined }),
  loader: ({ context, deps }) => {
    const isCountyLevel = deps.level ? deps.level === "county" : true;
    void context.queryClient.prefetchQuery(geoJSONQueryOptions(getGeoJSONFile(null, isCountyLevel)));
  },
  component: MapsPageWrapper,
});
