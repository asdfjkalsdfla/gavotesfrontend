import { createFileRoute } from "@tanstack/react-router";
import VotesMap from "../../../views/VotesMap/index.jsx";
import { useVoterSelectionContext } from "../../../context/VoterSelectionContext";
import { geoJSONQueryOptions, getGeoJSONFile } from "../../../hooks/useGeoJSON.js";

function CountyMapsPage() {
  const { county } = Route.useParams();
  const countyFilter = county ? decodeURIComponent(county) : null;
  const pageProps = useVoterSelectionContext();
  return <VotesMap {...pageProps} countyFilter={countyFilter} initialZoom={10} />;
}

export const Route = createFileRoute("/counties/$county/maps")({
  loader: ({ context, params }) => {
    const countyFilter = params.county ? decodeURIComponent(params.county) : null;
    void context.queryClient.prefetchQuery(geoJSONQueryOptions(getGeoJSONFile(countyFilter, false)));
  },
  component: CountyMapsPage,
});
