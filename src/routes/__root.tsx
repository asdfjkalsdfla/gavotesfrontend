import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import * as z from "zod/mini";
import AppLayout from "../components/AppLayout.jsx";
import elections from "../elections.json";
import { prefetchElectionLevelData } from "../hooks/useElectionData.ts";

export interface RouterContext {
  queryClient: QueryClient;
}

const DEFAULT_CURRENT_ELECTION = elections.find((e) => e.isCurrentElection)?.name || "2026_general";
const ABSENTEE_METRICS = new Set(["votes", "turnoutAbs", "turnoutAbsSameDay", "turnoutAbsenteeBallots"]);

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

    const resultsCurrentName = (deps.resultsElectionRaceCurrentID || "2026_general||US Senate").split("||")[0];
    const resultsBaseName = (deps.resultsElectionRacePerviousID || "2024_general||President").split("||")[0];
    const params = {
      absenteeCurrentName: DEFAULT_CURRENT_ELECTION,
      absenteeBaseName: "2022_general",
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
