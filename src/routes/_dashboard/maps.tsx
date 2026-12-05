import { createFileRoute } from "@tanstack/react-router";
import { MapsRouteView, prefetchMapGeoJSON } from "@/components/RouteViews";

export const Route = createFileRoute("/_dashboard/maps")({
  loaderDeps: ({ search }) => ({ level: search?.level }),
  loader: ({ context, deps }) => {
    prefetchMapGeoJSON(context.queryClient, null, deps.level);
  },
  component: () => <MapsRouteView countyFilter={null} initialZoom={6.7} />,
});
