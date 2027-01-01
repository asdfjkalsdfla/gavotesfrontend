import { createFileRoute, Outlet } from "@tanstack/react-router";
import AppLayout from "@/components/layout/AppLayout";
import {
  DEFAULT_ABSENTEE_BASE_ELECTION,
  DEFAULT_COLOR_APPROACH,
  DEFAULT_CURRENT_ELECTION,
  DEFAULT_ELEVATION_APPROACH,
  DEFAULT_RESULTS_RACE_CURRENT_ID,
  DEFAULT_RESULTS_RACE_PREVIOUS_ID,
  DEFAULT_SCATTER_X_AXIS,
  DEFAULT_SCATTER_Y_AXIS,
} from "@/config/defaults";
import { ABSENTEE_METRICS } from "@/config/metrics";
import { ensureCountySliceData, ensureElectionLevelData, ensurePrecinctCountyData, prefetchElectionLevelData } from "@/hooks/useElectionData";
import { getDisplayTypeFromPathname, parseCountyFromPathname } from "@/lib/routes";

export const Route = createFileRoute("/_dashboard")({
  loaderDeps: ({ search }) => ({
    elevationApproach: search?.elevationApproach,
    colorApproach: search?.colorApproach,
    scatterXAxis: search?.scatterXAxis,
    scatterYAxis: search?.scatterYAxis,
    absenteeElectionBaseID: search?.absenteeElectionBaseID,
    resultsElectionRaceCurrentID: search?.resultsElectionRaceCurrentID,
    resultsElectionRacePreviousID: search?.resultsElectionRacePreviousID,
  }),
  loader: async ({ context, deps, location }) => {
    const displayType = getDisplayTypeFromPathname(location.pathname);
    const scatterX = deps.scatterXAxis || DEFAULT_SCATTER_X_AXIS;
    const scatterY = deps.scatterYAxis || DEFAULT_SCATTER_Y_AXIS;
    const elevation = deps.elevationApproach || DEFAULT_ELEVATION_APPROACH;
    const color = deps.colorApproach || DEFAULT_COLOR_APPROACH;
    const includeAbsentee =
      displayType === "table" ||
      (displayType === "scatter" && (ABSENTEE_METRICS.has(scatterX) || ABSENTEE_METRICS.has(scatterY))) ||
      (displayType === "map" && (elevation !== "none" || ABSENTEE_METRICS.has(color)));

    const resultsCurrentName = (deps.resultsElectionRaceCurrentID || DEFAULT_RESULTS_RACE_CURRENT_ID).split("||")[0];
    const resultsBaseName = (deps.resultsElectionRacePreviousID || DEFAULT_RESULTS_RACE_PREVIOUS_ID).split("||")[0];
    const params = {
      absenteeCurrentName: DEFAULT_CURRENT_ELECTION,
      absenteeBaseName: deps.absenteeElectionBaseID || DEFAULT_ABSENTEE_BASE_ELECTION,
      resultsCurrentName,
      resultsBaseName,
      includeAbsentee,
    };

    if (typeof window === "undefined") {
      const countyFilter = parseCountyFromPathname(location.pathname);

      // Skip hydrating heavy daily absentee JSONs into SSR HTML; the browser fetches
      // them from CloudFront cache after hydration.
      const ssrParams = { ...params, includeAbsentee: false };
      if (countyFilter) {
        // County pages dehydrate just this county's single summary row plus (for table & scatter)
        // this county's lightweight byCounty/ precinct JSONs so real precinct rows & scatter dots prerender in HTML.
        await Promise.all([
          ensureElectionLevelData(context.queryClient, { ...ssrParams, level: "state" }),
          ensureCountySliceData(context.queryClient, { ...ssrParams, county: countyFilter }),
          ...(displayType === "table" || displayType === "scatter"
            ? [ensurePrecinctCountyData(context.queryClient, { ...ssrParams, county: countyFilter })]
            : []),
        ]);
        return;
      }

      await Promise.all([
        ensureElectionLevelData(context.queryClient, { ...ssrParams, level: "state" }),
        ensureElectionLevelData(context.queryClient, { ...ssrParams, level: "county" }),
      ]);
      return;
    }

    prefetchElectionLevelData(context.queryClient, { ...params, level: "state" });
    prefetchElectionLevelData(context.queryClient, { ...params, level: "county" });
  },
  component: () => (
    <AppLayout>
      <Outlet />
    </AppLayout>
  ),
});
