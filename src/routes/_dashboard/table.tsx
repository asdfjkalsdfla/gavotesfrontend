import { createFileRoute } from "@tanstack/react-router";
import { TableRouteView } from "@/components/RouteViews";

export const Route = createFileRoute("/_dashboard/table")({
  component: () => <TableRouteView countyFilter={null} />,
});
