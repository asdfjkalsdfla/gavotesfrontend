import { useMemo, lazy, Suspense } from "react";
import { ZoomOut, ZoomIn, X } from "lucide-react";
import { ClientOnly, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { useElectionData } from "@/context/ElectionDataProvider";
import { useActiveHover, useVoterSelectionContext } from "@/context/VoterSelectionContext";
import { useSummaryPreferences } from "./PreferenceContext";
import { numberFormat, numberFormatCurrency, numberFormatPercent, numberFormatRatio, formatLastUpdated, getMostRecentDate } from "@/lib/format";
import { buildViewPath, getDisplayTypeFromPathname } from "@/lib/routes";
import { buildNarrativeSummary, formatCountyName } from "@/lib/seo";
import { RDIndicator } from "@/components/RDIndicator";
import type ElectionResult from "@/lib/electionResults/ElectionResult";
import type ElectionResultComparison from "@/lib/electionResults/ElectionResultComparison";
import type { ElectionRace } from "@/lib/electionResults/types";

const VotesByDateChart = lazy(() => import("./VotesByDateChart"));
const VoteModeTable = lazy(() => import("./VoteModeTable"));
const HistoricalTrendChart = lazy(() => import("./HistoricalTrendChart"));

interface VoteSummaryProps {
  countyFilter: string | null;
}

export default function VoteSummary({ countyFilter }: VoteSummaryProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeSelection, updateActiveSelection, isCountyLevel, updateIsCountyLevel, updateUserHasSetLevel } = useVoterSelectionContext();
  const activeHover = useActiveHover();

  const {
    locationResults,
    countyResults,
    statewideResults,
    currentElectionRace,
    previousElectionRace,
    currentAbsenteeElection,
    baseAbsenteeElection,
    isLoading,
    isSummaryLoading,
    isError,
    error,
  } = useElectionData();
  const summaryPrefs = useSummaryPreferences();
  const showVoteMode = summaryPrefs?.showVoteMode ?? false;
  const showAbsentee = summaryPrefs?.showAbsentee ?? false;
  const showDemographics = summaryPrefs?.showDemographics ?? true;
  const showHistoricalTrend = summaryPrefs?.showHistoricalTrend ?? true;

  const displayType = getDisplayTypeFromPathname(location.pathname);

  const resultSummary = useMemo(() => {
    const source = activeHover || activeSelection;
    if (source && locationResults.has(source)) return locationResults.get(source)!;
    if (source && countyResults.has(source)) return countyResults.get(source)!;
    if (countyFilter && countyResults.has(countyFilter)) return countyResults.get(countyFilter)!;
    return statewideResults;
  }, [activeHover, activeSelection, countyFilter, locationResults, countyResults, statewideResults]);

  const lastUpdatedDisplay = useMemo(() => {
    const rawDate = getMostRecentDate(resultSummary?.lastUpdated, statewideResults?.lastUpdated);
    return rawDate ? formatLastUpdated(rawDate) : null;
  }, [resultSummary?.lastUpdated, statewideResults?.lastUpdated]);

  if (isSummaryLoading ?? isLoading) return <span>Loading...</span>;
  if ((isSummaryLoading ?? isLoading) && !resultSummary?.id) return <span>Loading...</span>;
  if (isError) return <span>Error loading data: {error?.message}</span>;
  if (!resultSummary) return <span>No data available</span>;

  const absenteeElectionBaseLabel = baseAbsenteeElection?.label ?? "";
  const absenteeElectionCurrentLabel = currentAbsenteeElection?.label ?? "";

  const historyLevel = resultSummary.PRECINCT_N ? "precinct" : resultSummary.CTYNAME ? "county" : "state";
  const historyLocationId = historyLevel === "state" ? null : resultSummary.id || resultSummary.CTYNAME || null;
  const formattedCounty = resultSummary.CTYNAME ? formatCountyName(resultSummary.CTYNAME) : null;
  const headingText = formattedCounty
    ? resultSummary.PRECINCT_N
      ? `${formattedCounty} County — ${resultSummary.PRECINCT_N}`
      : `${formattedCounty} County`
    : "The State of Georgia";
  const narrativeSummary = !resultSummary.PRECINCT_N
    ? buildNarrativeSummary({
        row: resultSummary,
        currentRace: currentElectionRace,
        previousRace: previousElectionRace,
        county: resultSummary.CTYNAME || null,
      })
    : null;

  return (
    <Card id="regionSummaryName" className="scroll-mt-[60px] md:scroll-mt-0">
      <CardHeader>
        <nav aria-label="Breadcrumb" className="mb-1 text-xs text-slate-500">
          {formattedCounty ? (
            <>
              <Link
                to="/"
                search={true}
                className="hover:text-slate-900 hover:underline"
                onClick={() => {
                  updateActiveSelection(null);
                  updateIsCountyLevel(true);
                  updateUserHasSetLevel(true);
                }}
              >
                Georgia
              </Link>
              <span className="mx-1.5" aria-hidden="true">
                /
              </span>
              <Link to="/counties" search={true} className="hover:text-slate-900 hover:underline">
                Counties
              </Link>
              <span className="mx-1.5" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-700">{formattedCounty} County</span>
            </>
          ) : (
            <Link to="/counties" search={true} className="hover:text-slate-900 hover:underline">
              Browse all 159 Georgia counties →
            </Link>
          )}
        </nav>
        <h1 className="text-2xl font-semibold leading-none tracking-tight">
          {headingText}{" "}
          {activeSelection && activeSelection === resultSummary.id && (
            <span className="float-right">
              <Button
                className="h-6 w-6"
                variant="ghost"
                size="icon"
                aria-label="Clear location selection"
                onClick={() => {
                  const newSelection = resultSummary.PRECINCT_N && countyFilter ? resultSummary.CTYNAME : null;
                  updateActiveSelection(newSelection);
                  if (resultSummary.PRECINCT_N && countyFilter) {
                    void navigate({ to: buildViewPath(displayType, resultSummary.CTYNAME), search: true });
                  } else {
                    void navigate({ to: buildViewPath(displayType), search: true });
                  }
                }}
              >
                <X />
              </Button>
            </span>
          )}
        </h1>
        <CardDescription>Election results</CardDescription>
        {narrativeSummary && <p className="pt-1 text-xs leading-relaxed text-slate-600">{narrativeSummary}</p>}
      </CardHeader>
      <CardContent className="grid gap-1">
        {!resultSummary.PRECINCT_N && (
          <div>
            {isCountyLevel ? (
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (resultSummary.CTYNAME) {
                      void navigate({ to: buildViewPath(displayType, resultSummary.CTYNAME), search: true });
                    }
                    updateIsCountyLevel(false);
                    updateUserHasSetLevel(true);
                  }}
                >
                  <ZoomIn className="ml-2 mr-2 h-3 w-3" />
                  <span className="mr-2">Precinct Level</span>
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigate({ to: buildViewPath(displayType), search: true });
                  updateIsCountyLevel(true);
                  updateUserHasSetLevel(true);
                }}
              >
                <ZoomOut className="ml-2 mr-2 h-3 w-3" />
                <span className="mr-2">County Level</span>
              </Button>
            )}
          </div>
        )}
        {showAbsentee && (
          <div>
            <h2 className="text-lg font-bold pt-6">Absentee Ballots</h2>
            <div className="grid grid-cols-[6fr_4fr] w-full items-center gap-1.5 p-2">
              <div>Accepted {absenteeElectionCurrentLabel}</div>
              <div className="text-right">{numberFormat.format(resultSummary?.absenteeCurrent?.totalAbsenteeVotes ?? 0)}</div>
              <div>Accepted at Same Date in {absenteeElectionBaseLabel}</div>
              <div className="text-right">
                {numberFormat.format(
                  resultSummary?.absenteeBallotComparison?.previousVotesSameDay ?? resultSummary?.absenteeBase?.absenteeVotesAsOfCurrentDate ?? 0,
                )}
              </div>
              <div>vs. Same Day</div>
              <div className="text-right">{numberFormatRatio.format(resultSummary?.absenteeBallotComparison?.turnoutAbsenteeBallotsSameDay ?? 0)}</div>
              <div>Total Accepted in {absenteeElectionBaseLabel}</div>
              <div className="text-right">{numberFormat.format(resultSummary?.absenteeBase?.totalAbsenteeVotes ?? 0)}</div>
              <div>% of Total</div>
              <div className="text-right">{numberFormatRatio.format(resultSummary?.absenteeBallotComparison?.turnoutAbsenteeBallots ?? 0)}</div>
            </div>
          </div>
        )}
        <ElectionResultSummary
          race={currentElectionRace}
          raceResult={resultSummary?.electionResultsCurrent}
          raceComparison={resultSummary.electionResultsComparison}
          showVoteMode={showVoteMode}
        />
        {resultSummary.electionResultsComparison && (
          <ElectionResultSummary race={previousElectionRace} raceResult={resultSummary?.electionResultsBase} showVoteMode={showVoteMode} />
        )}
        {showHistoricalTrend && (
          <>
            <h2 className="text-lg font-bold pt-6">Historical Trend (2016–2026)</h2>
            <ClientOnly fallback={<div className="h-[220px] pt-2 text-xs text-muted-foreground">Loading historical trend...</div>}>
              <Suspense fallback={<div className="h-[220px] pt-2 text-xs text-muted-foreground">Loading historical trend...</div>}>
                <HistoricalTrendChart level={historyLevel} locationId={historyLocationId} />
              </Suspense>
            </ClientOnly>
          </>
        )}
        {showDemographics && (resultSummary?.demographics?.total ?? 0) > 0 && resultSummary.demographics && (
          <>
            <h2 className="text-lg font-bold pt-6">Demographics ({resultSummary.demographics.source ?? "Census ACS 2020–2024"})</h2>
            <div className="grid grid-cols-[6fr_4fr] w-full items-center gap-1.5 p-2">
              <div>Population</div>
              <div className="text-right">{numberFormat.format(resultSummary.demographics.total ?? 0)}</div>
              <div>Voting-Age (18+)</div>
              <div className="text-right">
                {numberFormat.format(resultSummary.demographics.vap ?? 0)} ({numberFormatPercent.format(resultSummary.demographics.vapPer ?? 0)})
              </div>
              <div>White (non-Hispanic)</div>
              <div className="text-right">{numberFormatPercent.format(resultSummary.demographics.whitePer ?? 0)}</div>
              <div>Black (non-Hispanic)</div>
              <div className="text-right">{numberFormatPercent.format(resultSummary.demographics.blackPer ?? 0)}</div>
              <div>Hispanic / Latino</div>
              <div className="text-right">{numberFormatPercent.format(resultSummary.demographics.hispanicPer ?? 0)}</div>
              <div>Asian (non-Hispanic)</div>
              <div className="text-right">{numberFormatPercent.format(resultSummary.demographics.asianPer ?? 0)}</div>
              <div>Other / Multiracial</div>
              <div className="text-right">{numberFormatPercent.format(resultSummary.demographics.otherPer ?? 0)}</div>
              <div>Female / Male</div>
              <div className="text-right">
                {numberFormatPercent.format(resultSummary.demographics.femalePer ?? 0)} / {numberFormatPercent.format(resultSummary.demographics.malePer ?? 0)}
              </div>
              <div>Age 18–29 / 30–44 (of 18+)</div>
              <div className="text-right">
                {numberFormatPercent.format(resultSummary.demographics.age18to29Per ?? 0)} /{" "}
                {numberFormatPercent.format(resultSummary.demographics.age30to44Per ?? 0)}
              </div>
              <div>Age 45–64 / 65+ (of 18+)</div>
              <div className="text-right">
                {numberFormatPercent.format(resultSummary.demographics.age45to64Per ?? 0)} /{" "}
                {numberFormatPercent.format(resultSummary.demographics.age65PlusPer ?? 0)}
              </div>
              <div>College Degree (25+)</div>
              <div className="text-right">{numberFormatPercent.format(resultSummary.demographics.collegePer ?? 0)}</div>
              {resultSummary.demographics.medianIncome !== undefined && (
                <>
                  <div>Median Household Income</div>
                  <div className="text-right">{numberFormatCurrency.format(resultSummary.demographics.medianIncome)}</div>
                </>
              )}
            </div>
          </>
        )}
        {showAbsentee && (
          <Suspense fallback={<div>Loading...</div>}>
            <h2 className="text-lg font-bold pt-6">Votes by Day</h2>
            <VotesByDateChart
              resultSummary={resultSummary}
              absenteeElectionCurrentLabel={absenteeElectionCurrentLabel}
              absenteeElectionBaseLabel={absenteeElectionBaseLabel}
            />
          </Suspense>
        )}
        {lastUpdatedDisplay && (
          <div className="text-right">
            <small>
              <i>Last Updated:</i> {lastUpdatedDisplay}
            </small>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface ElectionResultSummaryProps {
  race: ElectionRace | undefined;
  raceResult: ElectionResult | undefined;
  raceComparison?: ElectionResultComparison;
  showVoteMode: boolean;
}

function ElectionResultSummary({ race, raceResult, raceComparison, showVoteMode }: ElectionResultSummaryProps) {
  const estVapTurnout = raceResult?.estVapTurnout;
  return (
    <div>
      <h2 className="text-lg font-bold pt-6">
        {race?.election?.label} - {race?.name}
      </h2>
      <div className="grid grid-cols-[6fr_4fr] items-center gap-1.5 p-2">
        <div>{race?.republican} (R)</div>
        <div className="text-right">
          {numberFormat.format(raceResult?.republican ?? 0)} ({numberFormatPercent.format(raceResult?.perRepublican ?? 0)})
        </div>
        <div>{race?.democratic} (D)</div>
        <div className="text-right">
          {numberFormat.format(raceResult?.democratic ?? 0)} ({numberFormatPercent.format(raceResult?.perDemocratic ?? 0)})
        </div>
        <div>Vote Margin</div>
        <div className="text-right">
          <RDIndicator value={raceResult?.marginDemocratic} /> {numberFormat.format(Math.abs(raceResult?.marginRepublican ?? 0))} (
          {numberFormatPercent.format(Math.abs(raceResult?.marginPerRepublican ?? 0))})
        </div>
        {estVapTurnout !== undefined && (
          <>
            <div>Est. VAP Turnout</div>
            <div className="text-right">{numberFormatPercent.format(estVapTurnout)}</div>
          </>
        )}
        {raceComparison && (
          <>
            <div>Swing (Shift in R/D %)</div>
            <div className="text-right">
              <RDIndicator value={raceComparison.perShiftDemocratic} /> {numberFormatPercent.format(Math.abs(raceComparison.perShiftDemocratic ?? 0))}
            </div>
            <div>% of Previous Turnout</div>
            <div className="text-right">{numberFormatPercent.format(raceComparison.totalVotesPercent)}</div>
            <div>Shift in Vote Margin (normalized)</div>
            <div className="text-right">
              <RDIndicator value={raceComparison.voteShiftDemocraticNormalized} /> {numberFormat.format(Math.abs(raceComparison.voteShiftDemocraticNormalized))}
            </div>
          </>
        )}
      </div>
      {showVoteMode && (
        <>
          <br />
          <br />
          <b>Result by Vote Method</b>
          <br />
          <Suspense fallback={<div>Loading table...</div>}>
            <VoteModeTable race={race} resultsByMode={raceResult?.resultsByMode} />
          </Suspense>
        </>
      )}
    </div>
  );
}
