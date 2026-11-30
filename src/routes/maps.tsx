import { createFileRoute } from "@tanstack/react-router";
import VotesMap from "../views/VotesMap/index.jsx";
import { useVoterSelectionContext } from "../context/VoterSelectionContext";
import { geoJSONQueryOptions, getGeoJSONFile } from "../hooks/useGeoJSON.js";

// Wrapper component that gets props from context
function MapsPageWrapper() {
  const pageProps = useVoterSelectionContext();
  return <VotesMap {...pageProps} countyFilter={null} initialZoom={6.7} />;
}

export const Route = createFileRoute("/maps")({
  loaderDeps: ({ search }) => ({ level: search && "level" in search ? search.level : undefined }),
  loader: ({ context, deps }) => {
    const isCountyLevel = deps.level ? deps.level === "county" : true;
    void context.queryClient.prefetchQuery(geoJSONQueryOptions(getGeoJSONFile(null, isCountyLevel)));
  },
  component: MapsPageWrapper,
});
