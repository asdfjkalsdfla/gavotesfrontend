import { createFileRoute } from "@tanstack/react-router";
import { ScatterRouteView } from "@/components/RouteViews";
import { loadRouteMetaDescription } from "@/hooks/useElectionData";
import { buildDashboardHead } from "@/lib/seo";

export const Route = createFileRoute("/_dashboard/scatter")({
  loader: async ({ context }) => {
    const metaDescription = await loadRouteMetaDescription(context.queryClient, { displayType: "scatter" });
    return { metaDescription };
  },
  head: ({ loaderData }) => buildDashboardHead({ displayType: "scatter", canonicalPath: "/scatter", metaDescription: loaderData?.metaDescription }),
  component: ScatterRouteView,
});
