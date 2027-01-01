import { createFileRoute } from "@tanstack/react-router";
import { TableRouteView } from "@/components/RouteViews";
import { buildViewPath, decodeCountyParam } from "@/lib/routes";
import { buildDashboardHead } from "@/lib/seo";

function CountyTablePage() {
  const { county } = Route.useParams();
  return <TableRouteView countyFilter={decodeCountyParam(county)} />;
}

export const Route = createFileRoute("/_dashboard/counties/$county/table")({
  head: ({ params }) => {
    const county = decodeCountyParam(params.county);
    return buildDashboardHead({
      displayType: "table",
      county,
      canonicalPath: buildViewPath("table", county),
    });
  },
  component: CountyTablePage,
});
