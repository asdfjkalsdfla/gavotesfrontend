import { useState, useCallback, useMemo, lazy, Suspense, type ReactNode } from "react";
import { useParams, useSearch, useLocation, Link } from "@tanstack/react-router";
import Navigation from "./Navigation";
import WelcomeText from "./WelcomeText";
import VotesSummary from "@/views/VotesSummary";
import { ElectionSelectionContextProvider } from "@/context/ElectionSelectionContext";
import { ElectionDataProvider } from "@/context/ElectionDataProvider";
import { VoterSelectionProvider } from "@/context/VoterSelectionContext";
import { ScatterPlotPreferenceContextProvider, useScatterPreference } from "@/views/VotesScatter/PreferenceContext";
import { MapsPreferenceContextProvider, useMapPreference } from "@/views/VotesMap/PreferenceContext";
import { SummaryPreferenceContextProvider, useSummaryPreferences } from "@/views/VotesSummary/PreferenceContext";
import { ABSENTEE_METRICS, DEMOGRAPHIC_METRICS } from "@/config/metrics";
import { decodeCountyParam, getDisplayTypeFromPathname, type DisplayType } from "@/lib/routes";

const VoteMapOptions = lazy(() => import("@/views/VoteMapOptions"));

interface DashboardDataBridgeProps {
  isCountyLevel: boolean;
  countyFilter: string | null;
  displayType: DisplayType;
  children: ReactNode;
}

function DashboardDataBridge({ isCountyLevel, countyFilter, displayType, children }: DashboardDataBridgeProps) {
  const mapPrefs = useMapPreference();
  const scatterPrefs = useScatterPreference();
  const summaryPrefs = useSummaryPreferences();

  const includeDemographics =
    displayType === "table" ||
    Boolean(summaryPrefs?.showDemographics) ||
    (mapPrefs ? DEMOGRAPHIC_METRICS.has(mapPrefs.colorApproach) : false) ||
    (scatterPrefs ? DEMOGRAPHIC_METRICS.has(scatterPrefs.scatterXAxis) || DEMOGRAPHIC_METRICS.has(scatterPrefs.scatterYAxis) : false);

  const includeAbsentee =
    displayType === "table" ||
    Boolean(summaryPrefs?.showAbsentee) ||
    (displayType === "scatter" &&
      Boolean(scatterPrefs && (ABSENTEE_METRICS.has(scatterPrefs.scatterXAxis) || ABSENTEE_METRICS.has(scatterPrefs.scatterYAxis)))) ||
    (displayType === "map" &&
      Boolean(mapPrefs && (mapPrefs.elevationApproach !== "none" || ABSENTEE_METRICS.has(mapPrefs.colorApproach) || mapPrefs.turnoutFilter?.enabled)));

  return (
    <ElectionDataProvider isCountyLevel={isCountyLevel} countyFilter={countyFilter} includeDemographics={includeDemographics} includeAbsentee={includeAbsentee}>
      {children}
    </ElectionDataProvider>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const params = useParams({ strict: false });
  const search = useSearch({ strict: false });

  const countyFilter = decodeCountyParam(params.county);
  const levelParam = search?.level;
  const isCountyLevelInitial = levelParam ? levelParam === "county" : !countyFilter;

  const welcomeMessageShown = localStorage.getItem("welcomeShown");
  const hideWelcomeParam = search?.hideWelcome;
  const showWelcomeOnLoad = !(hideWelcomeParam === "true" || welcomeMessageShown);

  const displayType = getDisplayTypeFromPathname(location.pathname);

  const [activeHover, updateActiveHover] = useState<string | null>(null);
  const [activeSelection, updateActiveSelectionState] = useState<string | null>(countyFilter);
  const [userHasSetLevel, updateUserHasSetLevel] = useState(!isCountyLevelInitial);
  const [isCountyLevel, updateIsCountyLevel] = useState(isCountyLevelInitial);

  const updateActiveSelection = useCallback((selection: string | null) => {
    updateActiveSelectionState(selection);
    const elementRegionSummary = document.getElementById("regionSummaryName");
    if (elementRegionSummary) elementRegionSummary.scrollIntoView(true);
  }, []);

  const [showOptions, updateShowOptions] = useState(false);
  const [showWelcome, updateShowWelcome] = useState(showWelcomeOnLoad);

  const selectionContextValue = useMemo(
    () => ({
      isCountyLevel,
      activeSelection,
      userHasSetLevel,
      updateActiveSelection,
      updateIsCountyLevel,
      updateUserHasSetLevel,
    }),
    [isCountyLevel, activeSelection, userHasSetLevel, updateActiveSelection],
  );

  return (
    <ElectionSelectionContextProvider>
      <MapsPreferenceContextProvider>
        <ScatterPlotPreferenceContextProvider>
          <SummaryPreferenceContextProvider>
            <DashboardDataBridge isCountyLevel={isCountyLevel} countyFilter={countyFilter} displayType={displayType}>
              <VoterSelectionProvider value={selectionContextValue} activeHover={activeHover} updateActiveHover={updateActiveHover}>
                <div className="grid grid-cols-[100vw] grid-rows-[auto_minmax(0,1fr)] md:h-screen">
                  <header className="col-start-1 z-[999] bg-slate-950 py-2 px-5 h-auto top-0 text-white text-lg leading-5 [&_img]:inline [&_svg]:inline">
                    <nav className="mx-auto h-full flex items-center justify-between" aria-label="Global">
                      <div className="flex lg:flex-1">
                        <Link to="/" search={true} className="inline-flex items-center">
                          <span className="pr-3">
                            <img src="/peach.webp" height="20px" width="20px" alt="Georgia peach logo" />
                          </span>
                          <span>
                            Georgia Votes <span className="uppercase font-bold">Visual</span>
                          </span>
                        </Link>
                      </div>

                      <Navigation updateShowOptions={updateShowOptions} showOptions={showOptions} />
                    </nav>
                  </header>
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] md:h-full">
                    <div className={displayType === "table" && !showOptions ? "col-span-full overflow-auto" : "min-h-[60vh] md:col-span-2 md:h-full"}>
                      {children}
                    </div>
                    {(displayType !== "table" || showOptions) && (
                      <div className="p-4 md:col-span-1 md:overflow-y-auto">
                        {showWelcome && <WelcomeText updateShowWelcome={updateShowWelcome} />}
                        {(showOptions || showWelcome) && (
                          <Suspense fallback={null}>
                            <VoteMapOptions updateShowOptions={updateShowOptions} displayType={displayType} />
                          </Suspense>
                        )}
                        <Suspense fallback={<div>Loading...</div>}>
                          <VotesSummary countyFilter={countyFilter} />
                        </Suspense>
                      </div>
                    )}
                  </div>
                </div>
              </VoterSelectionProvider>
            </DashboardDataBridge>
          </SummaryPreferenceContextProvider>
        </ScatterPlotPreferenceContextProvider>
      </MapsPreferenceContextProvider>
    </ElectionSelectionContextProvider>
  );
}
