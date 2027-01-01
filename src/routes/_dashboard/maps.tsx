import { createFileRoute } from "@tanstack/react-router";
import { MapsRouteView, prefetchMapGeoJSON } from "@/components/RouteViews";
import { buildDashboardHead } from "@/lib/seo";

export const Route = createFileRoute("/_dashboard/maps")({
  head: () => buildDashboardHead({ displayType: "map", canonicalPath: "/" }),
  loaderDeps: ({ search }) => ({ level: search?.level }),
  loader: ({ context, deps }) => {
    prefetchMapGeoJSON(context.queryClient, null, deps.level);
  },
  component: () => <MapsRouteView countyFilter={null} initialZoom={6.7} />,
});
