import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useVoterSelectionContext } from "../../../context/VoterSelectionContext";
import { geoJSONQueryOptions, getGeoJSONFile } from "../../../hooks/useGeoJSON.js";

const VotesMap = lazy(() => import("../../../views/VotesMap/index.jsx"));

const mapFallback = (
  <div style={{ height: "100%", width: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#475569", fontSize: 14 }}>
    Loading map...
  </div>
);

function CountyMapsPage() {
  const { county } = Route.useParams();
  const countyFilter = county ? decodeURIComponent(county) : null;
  const pageProps = useVoterSelectionContext();
  return (
    <Suspense fallback={mapFallback}>
      <VotesMap {...pageProps} countyFilter={countyFilter} initialZoom={10} />
    </Suspense>
  );
}

export const Route = createFileRoute("/counties/$county/maps")({
  loader: ({ context, params }) => {
    const countyFilter = params.county ? decodeURIComponent(params.county) : null;
    void context.queryClient.prefetchQuery(geoJSONQueryOptions(getGeoJSONFile(countyFilter, false)));
  },
  component: CountyMapsPage,
});
