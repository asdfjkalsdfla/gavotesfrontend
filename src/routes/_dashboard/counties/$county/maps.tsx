import { createFileRoute } from "@tanstack/react-router";
import { MapsRouteView, prefetchMapGeoJSON } from "@/components/RouteViews";
import { buildViewPath, decodeCountyParam } from "@/lib/routes";
import { buildDashboardHead } from "@/lib/seo";

function CountyMapsPage() {
  const { county } = Route.useParams();
  return <MapsRouteView countyFilter={decodeCountyParam(county)} initialZoom={10} />;
}

export const Route = createFileRoute("/_dashboard/counties/$county/maps")({
  head: ({ params }) => {
    const county = decodeCountyParam(params.county);
    return buildDashboardHead({
      displayType: "map",
      county,
      canonicalPath: buildViewPath("map", county),
    });
  },
  loader: ({ context, params }) => {
    prefetchMapGeoJSON(context.queryClient, decodeCountyParam(params.county));
  },
  component: CountyMapsPage,
});
