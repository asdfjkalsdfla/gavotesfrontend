import { createFileRoute } from "@tanstack/react-router";
import { TableRouteView } from "@/components/RouteViews";
import { loadRouteMetaDescription } from "@/hooks/useElectionData";
import { buildViewPath, decodeCountyParam } from "@/lib/routes";
import { buildDashboardHead } from "@/lib/seo";

function CountyTablePage() {
  const { county } = Route.useParams();
  return <TableRouteView countyFilter={decodeCountyParam(county)} />;
}

export const Route = createFileRoute("/_dashboard/counties/$county/table")({
  loader: async ({ context, params }) => {
    const county = decodeCountyParam(params.county);
    const metaDescription = await loadRouteMetaDescription(context.queryClient, { county, displayType: "table" });
    return { metaDescription };
  },
  head: ({ params, loaderData }) => {
    const county = decodeCountyParam(params.county);
    return buildDashboardHead({
      displayType: "table",
      county,
      canonicalPath: buildViewPath("table", county),
      metaDescription: loaderData?.metaDescription,
    });
  },
  component: CountyTablePage,
});
