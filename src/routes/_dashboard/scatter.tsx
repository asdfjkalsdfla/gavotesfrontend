import { createFileRoute } from "@tanstack/react-router";
import { ScatterRouteView } from "@/components/RouteViews";
import { buildDashboardHead } from "@/lib/seo";

export const Route = createFileRoute("/_dashboard/scatter")({
  head: () => buildDashboardHead({ displayType: "scatter", canonicalPath: "/scatter" }),
  component: ScatterRouteView,
});
