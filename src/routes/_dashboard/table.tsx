import { createFileRoute } from "@tanstack/react-router";
import { TableRouteView } from "@/components/RouteViews";
import { buildDashboardHead } from "@/lib/seo";

export const Route = createFileRoute("/_dashboard/table")({
  head: () => buildDashboardHead({ displayType: "table", canonicalPath: "/table" }),
  component: () => <TableRouteView countyFilter={null} />,
});
