import { createFileRoute } from "@tanstack/react-router";
import { ScatterRouteView } from "@/components/RouteViews";

export const Route = createFileRoute("/_dashboard/counties/$county/scatter")({
  component: ScatterRouteView,
});
