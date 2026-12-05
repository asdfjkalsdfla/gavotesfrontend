import { createFileRoute } from "@tanstack/react-router";
import { TableRouteView } from "@/components/RouteViews";
import { decodeCountyParam } from "@/lib/routes";

function CountyTablePage() {
  const { county } = Route.useParams();
  return <TableRouteView countyFilter={decodeCountyParam(county)} />;
}

export const Route = createFileRoute("/_dashboard/counties/$county/table")({
  component: CountyTablePage,
});
