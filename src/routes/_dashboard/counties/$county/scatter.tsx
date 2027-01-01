import { createFileRoute } from "@tanstack/react-router";
import { ScatterRouteView } from "@/components/RouteViews";
import { buildViewPath, decodeCountyParam } from "@/lib/routes";
import { buildDashboardHead } from "@/lib/seo";

export const Route = createFileRoute("/_dashboard/counties/$county/scatter")({
  head: ({ params }) => {
    const county = decodeCountyParam(params.county);
    return buildDashboardHead({
      displayType: "scatter",
      county,
      canonicalPath: buildViewPath("scatter", county),
    });
  },
  component: ScatterRouteView,
});
