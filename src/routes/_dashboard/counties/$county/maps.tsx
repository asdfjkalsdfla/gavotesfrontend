import { createFileRoute } from "@tanstack/react-router";
import { MapsRouteView, prefetchMapGeoJSON } from "@/components/RouteViews";
import { loadRouteMetaDescription } from "@/hooks/useElectionData";
import { buildViewPath, decodeCountyParam } from "@/lib/routes";
import { buildDashboardHead } from "@/lib/seo";

function CountyMapsPage() {
  const { county } = Route.useParams();
  return <MapsRouteView countyFilter={decodeCountyParam(county)} initialZoom={10} />;
}

export const Route = createFileRoute("/_dashboard/counties/$county/maps")({
  loader: async ({ context, params }) => {
    const county = decodeCountyParam(params.county);
    prefetchMapGeoJSON(context.queryClient, county);
    const metaDescription = await loadRouteMetaDescription(context.queryClient, { county, displayType: "map" });
    return { metaDescription };
  },
  head: ({ params, loaderData }) => {
    const county = decodeCountyParam(params.county);
    return buildDashboardHead({
      displayType: "map",
      county,
      canonicalPath: buildViewPath("map", county),
      metaDescription: loaderData?.metaDescription,
    });
  },
  component: CountyMapsPage,
});
