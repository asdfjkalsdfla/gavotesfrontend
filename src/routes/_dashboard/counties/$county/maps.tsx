import { createFileRoute } from "@tanstack/react-router";
import { MapsRouteView, prefetchMapGeoJSON } from "@/components/RouteViews";
import { decodeCountyParam } from "@/lib/routes";

function CountyMapsPage() {
  const { county } = Route.useParams();
  return <MapsRouteView countyFilter={decodeCountyParam(county)} initialZoom={10} />;
}

export const Route = createFileRoute("/_dashboard/counties/$county/maps")({
  loader: ({ context, params }) => {
    prefetchMapGeoJSON(context.queryClient, decodeCountyParam(params.county));
  },
  component: CountyMapsPage,
});
