import { createFileRoute } from "@tanstack/react-router";
import { MapsRouteView, prefetchMapGeoJSON } from "@/components/RouteViews";
import { loadRouteMetaDescription } from "@/hooks/useElectionData";
import { buildDashboardHead } from "@/lib/seo";

export const Route = createFileRoute("/_dashboard/maps")({
  loaderDeps: ({ search }) => ({ level: search?.level }),
  loader: async ({ context, deps }) => {
    prefetchMapGeoJSON(context.queryClient, null, deps.level);
    const metaDescription = await loadRouteMetaDescription(context.queryClient, { displayType: "map" });
    return { metaDescription };
  },
  head: ({ loaderData }) => buildDashboardHead({ displayType: "map", canonicalPath: "/", metaDescription: loaderData?.metaDescription }),
  component: () => <MapsRouteView countyFilter={null} initialZoom={6.7} />,
});
