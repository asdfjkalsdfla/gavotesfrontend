import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import * as z from "zod/mini";
import AppLayout from "@/components/AppLayout.jsx";
import {
  DEFAULT_ABSENTEE_BASE_ELECTION,
  DEFAULT_CURRENT_ELECTION,
  DEFAULT_RESULTS_RACE_CURRENT_ID,
  DEFAULT_RESULTS_RACE_PREVIOUS_ID,
} from "@/config/defaults";
import { ABSENTEE_METRICS } from "@/config/metrics";
import { prefetchElectionLevelData } from "@/hooks/useElectionData";

export interface RouterContext {
  queryClient: QueryClient;
}

// Define search schema for URL parameters that apply globally
const searchSchema = z.optional(
  z.object({
    level: z.optional(z.string()),
    hideWelcome: z.optional(z.string()),
    hideOptions: z.optional(z.string()),
    elevationApproach: z.optional(z.string()),
    colorApproach: z.optional(z.string()),
    resultsElectionRaceCurrentID: z.optional(z.string()),
    resultsElectionRacePerviousID: z.optional(z.string()),
  }),
);

export const Route = createRootRouteWithContext<RouterContext>()({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({
    elevationApproach: search && "elevationApproach" in search ? search.elevationApproach : undefined,
    colorApproach: search && "colorApproach" in search ? search.colorApproach : undefined,
    resultsElectionRaceCurrentID:
      search && "resultsElectionRaceCurrentID" in search ? search.resultsElectionRaceCurrentID : undefined,
    resultsElectionRacePerviousID:
      search && "resultsElectionRacePerviousID" in search ? search.resultsElectionRacePerviousID : undefined,
  }),
  loader: ({ context, deps, location }) => {
    const pathname = location.pathname;
    const isScatterOrTable = pathname.endsWith("/scatter") || pathname.endsWith("/table");
    const includeAbsentee =
      isScatterOrTable ||
      (Boolean(deps.elevationApproach) && deps.elevationApproach !== "none") ||
      (Boolean(deps.colorApproach) && ABSENTEE_METRICS.has(deps.colorApproach!));

    const resultsCurrentName = (deps.resultsElectionRaceCurrentID || DEFAULT_RESULTS_RACE_CURRENT_ID).split("||")[0];
    const resultsBaseName = (deps.resultsElectionRacePerviousID || DEFAULT_RESULTS_RACE_PREVIOUS_ID).split("||")[0];
    const params = {
      absenteeCurrentName: DEFAULT_CURRENT_ELECTION,
      absenteeBaseName: DEFAULT_ABSENTEE_BASE_ELECTION,
      resultsCurrentName,
      resultsBaseName,
      includeAbsentee,
    };
    prefetchElectionLevelData(context.queryClient, { ...params, level: "state" });
    prefetchElectionLevelData(context.queryClient, { ...params, level: "county" });
  },
  component: () => (
    <AppLayout>
      <Outlet />
    </AppLayout>
  ),
});
