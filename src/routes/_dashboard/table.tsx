import { createFileRoute } from "@tanstack/react-router";
import { TableRouteView } from "@/components/RouteViews";
import { loadRouteMetaDescription } from "@/hooks/useElectionData";
import { buildDashboardHead } from "@/lib/seo";

export const Route = createFileRoute("/_dashboard/table")({
  loader: async ({ context }) => {
    const metaDescription = await loadRouteMetaDescription(context.queryClient, { displayType: "table" });
    return { metaDescription };
  },
  head: ({ loaderData }) => buildDashboardHead({ displayType: "table", canonicalPath: "/table", metaDescription: loaderData?.metaDescription }),
  component: () => <TableRouteView countyFilter={null} />,
});
