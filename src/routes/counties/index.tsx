import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Map as MapIcon, ScatterChart, Search, Table2 } from "lucide-react";
import Navigation from "@/components/layout/Navigation";
import { RDIndicator } from "@/components/RDIndicator";
import { DEFAULT_RESULTS_RACE_CURRENT_ID, DEFAULT_RESULTS_RACE_PREVIOUS_ID } from "@/config/defaults";
import electionsData from "@/data/elections.json";
import countiesBB from "@/data/VotesMapCountiesBB.json";
import { buildApiUrl, buildDemographicsUrl, dataFileQueryOptions } from "@/hooks/useElectionData";
import { combineElectionData, type RawDataRow } from "@/lib/electionResults/combineElectionData";
import type { Election, ElectionRace } from "@/lib/electionResults/types";
import { numberFormat, numberFormatPercent } from "@/lib/format";
import { buildViewPath } from "@/lib/routes";
import { buildCountiesDirectoryHead, formatCountyName } from "@/lib/seo";

const ALL_COUNTIES = Object.keys(countiesBB)
  .filter((name) => name !== "STATE")
  .sort();

function resolveRace(raceId: string | undefined, fallbackId: string): ElectionRace | null {
  const effectiveId = raceId && raceId.includes("||") ? raceId : fallbackId;
  const [electionName, raceName] = effectiveId.split("||");
  const election = (electionsData as Election[]).find((e) => e.name === electionName);
  const race = election?.races.find((r) => r.name === raceName);
  if (!election || !race) return null;
  return { name: race.name, republican: race.republican, democratic: race.democratic, election };
}

const DEMOGRAPHICS_URL = buildDemographicsUrl("county");

export const Route = createFileRoute("/counties/")({
  head: () => buildCountiesDirectoryHead(),
  loaderDeps: ({ search }) => ({
    resultsElectionRaceCurrentID: search?.resultsElectionRaceCurrentID,
    resultsElectionRacePreviousID: search?.resultsElectionRacePreviousID,
  }),
  loader: async ({ context, deps }) => {
    const currentRace = resolveRace(deps.resultsElectionRaceCurrentID, DEFAULT_RESULTS_RACE_CURRENT_ID);
    const previousRace = resolveRace(deps.resultsElectionRacePreviousID, DEFAULT_RESULTS_RACE_PREVIOUS_ID);
    const currentUrl = currentRace?.election ? buildApiUrl("electionResults", "electionResultsSummary", currentRace.election.name, "county") : null;
    const previousUrl = previousRace?.election ? buildApiUrl("electionResults", "electionResultsSummary", previousRace.election.name, "county") : null;
    const queries = [
      dataFileQueryOptions<RawDataRow[]>(currentUrl, "Election Results Current"),
      dataFileQueryOptions<RawDataRow[]>(previousUrl, "Election Result Base"),
      dataFileQueryOptions<RawDataRow[]>(DEMOGRAPHICS_URL, "Demographics"),
    ];
    if (typeof window === "undefined") {
      await Promise.all(queries.map((q) => context.queryClient.ensureQueryData(q).catch(() => null)));
      return;
    }
    for (const q of queries) {
      void context.queryClient.prefetchQuery(q);
    }
  },
  component: CountiesDirectoryPage,
});

function CountiesDirectoryPage() {
  const [filter, setFilter] = useState("");
  const search = Route.useSearch();

  const currentRace = useMemo(() => resolveRace(search?.resultsElectionRaceCurrentID, DEFAULT_RESULTS_RACE_CURRENT_ID), [search?.resultsElectionRaceCurrentID]);
  const previousRace = useMemo(
    () => resolveRace(search?.resultsElectionRacePreviousID, DEFAULT_RESULTS_RACE_PREVIOUS_ID),
    [search?.resultsElectionRacePreviousID],
  );
  const currentUrl = currentRace?.election ? buildApiUrl("electionResults", "electionResultsSummary", currentRace.election.name, "county") : null;
  const previousUrl = previousRace?.election ? buildApiUrl("electionResults", "electionResultsSummary", previousRace.election.name, "county") : null;

  const currentQuery = useQuery(dataFileQueryOptions<RawDataRow[]>(currentUrl, "Election Results Current"));
  const previousQuery = useQuery(dataFileQueryOptions<RawDataRow[]>(previousUrl, "Election Result Base"));
  const demographicsQuery = useQuery(dataFileQueryOptions<RawDataRow[]>(DEMOGRAPHICS_URL, "Demographics"));

  const countyMap = useMemo(
    () =>
      combineElectionData({
        electionResultsCurrentJSON: currentQuery.data,
        electionResultBaseJSON: previousQuery.data,
        demographicsJSON: demographicsQuery.data,
        isCountyLevel: true,
        resultsElectionRaceCurrent: currentRace,
        resultsElectionRacePrevious: previousRace,
      }),
    [currentQuery.data, previousQuery.data, demographicsQuery.data, currentRace, previousRace],
  );

  const normalizedFilter = filter.trim().toLowerCase();
  const visibleCounties = useMemo(() => {
    if (!normalizedFilter) return ALL_COUNTIES;
    return ALL_COUNTIES.filter((county) => formatCountyName(county).toLowerCase().includes(normalizedFilter));
  }, [normalizedFilter]);

  return (
    <div className="min-h-screen bg-slate-50/40 text-slate-900">
      <Navigation displayType="counties" />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <nav aria-label="Breadcrumb" className="mb-3 text-xs text-slate-500">
          <Link to="/" search={true} className="hover:text-slate-900 hover:underline">
            Georgia
          </Link>
          <span className="mx-1.5" aria-hidden="true">
            /
          </span>
          <span className="font-medium text-slate-700">Counties</span>
        </nav>

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950">Georgia Counties Election Results</h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Explore precinct-level election maps, sortable results tables, scatter plots, vote swings, and Census demographics for all 159 Georgia counties
              (2016–2026).
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter counties..."
              aria-label="Filter Georgia counties"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm shadow-2xs outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCounties.map((county) => {
            const display = formatCountyName(county);
            const row = countyMap.get(county);
            const cur = row?.electionResultsCurrent;
            const pop = row?.demographics?.total;
            return (
              <section key={county} className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-950">
                      <Link to={buildViewPath("map", county)} search={true} className="hover:underline">
                        {display} County
                      </Link>
                    </h2>
                    {cur && cur.marginPerRepublican !== undefined && (
                      <span className="shrink-0 text-xs font-medium text-slate-700">
                        <RDIndicator value={cur.marginDemocratic} /> {numberFormatPercent.format(Math.abs(cur.marginPerRepublican))}
                      </span>
                    )}
                  </div>
                  {cur && (
                    <p className="mt-1 text-xs text-slate-500">
                      {currentRace?.election?.label} {currentRace?.name}: {numberFormat.format(cur.totalVotes)} votes
                      {pop ? ` · Pop. ${numberFormat.format(pop)}` : ""}
                    </p>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 text-xs font-medium">
                  <Link
                    to={buildViewPath("map", county)}
                    search={true}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                  >
                    <MapIcon className="size-3.5 text-slate-400" />
                    Map
                  </Link>
                  <Link
                    to={buildViewPath("table", county)}
                    search={true}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                  >
                    <Table2 className="size-3.5 text-slate-400" />
                    Precinct Table
                  </Link>
                  <Link
                    to={buildViewPath("scatter", county)}
                    search={true}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                  >
                    <ScatterChart className="size-3.5 text-slate-400" />
                    Scatter
                  </Link>
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
