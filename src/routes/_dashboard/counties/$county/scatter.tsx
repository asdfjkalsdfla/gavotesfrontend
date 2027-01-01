import { createFileRoute } from "@tanstack/react-router";
import { ScatterRouteView } from "@/components/RouteViews";
import { loadRouteMetaDescription } from "@/hooks/useElectionData";
import { buildViewPath, decodeCountyParam } from "@/lib/routes";
import { buildDashboardHead } from "@/lib/seo";

export const Route = createFileRoute("/_dashboard/counties/$county/scatter")({
  loader: async ({ context, params }) => {
    const county = decodeCountyParam(params.county);
    const metaDescription = await loadRouteMetaDescription(context.queryClient, { county, displayType: "scatter" });
    return { metaDescription };
  },
  head: ({ params, loaderData }) => {
    const county = decodeCountyParam(params.county);
    return buildDashboardHead({
      displayType: "scatter",
      county,
      canonicalPath: buildViewPath("scatter", county),
      metaDescription: loaderData?.metaDescription,
    });
  },
  component: ScatterRouteView,
});
