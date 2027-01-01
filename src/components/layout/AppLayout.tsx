import { useState, useCallback, useEffect, useMemo, useSyncExternalStore, lazy, Suspense, type ReactNode } from "react";
import { useParams, useSearch, useLocation, useNavigate } from "@tanstack/react-router";
import Navigation from "./Navigation";
import WelcomeText from "./WelcomeText";
import VotesSummary from "@/views/VotesSummary";
import { useIsHydrated } from "@/hooks/useIsHydrated";
import { ElectionSelectionContextProvider } from "@/context/ElectionSelectionContext";
import { ElectionDataProvider } from "@/context/ElectionDataProvider";
import { VoterSelectionProvider } from "@/context/VoterSelectionContext";
import { ScatterPlotPreferenceContextProvider, useScatterPreference } from "@/views/VotesScatter/PreferenceContext";
import { MapsPreferenceContextProvider, useMapPreference } from "@/views/VotesMap/PreferenceContext";
import { SummaryPreferenceContextProvider, useSummaryPreferences } from "@/views/VotesSummary/PreferenceContext";
import { ABSENTEE_METRICS, DEMOGRAPHICS_DEPENDENT_METRICS } from "@/config/metrics";
import { buildViewPath, decodeCountyParam, getDisplayTypeFromPathname, type DisplayType } from "@/lib/routes";

const VoteMapOptions = lazy(() => import("@/views/VoteMapOptions"));
const LocationSearchDialog = lazy(() => import("./LocationSearchDialog"));
const subscribeNoop = () => () => {};

interface DashboardDataBridgeProps {
  isCountyLevel: boolean;
  countyFilter: string | null;
  displayType: DisplayType;
  enabled?: boolean;
  children: ReactNode;
}

function DashboardDataBridge({ isCountyLevel, countyFilter, displayType, enabled = true, children }: DashboardDataBridgeProps) {
  const mapPrefs = useMapPreference();
  const scatterPrefs = useScatterPreference();
  const summaryPrefs = useSummaryPreferences();

  const includeDemographics =
    displayType === "table" ||
    Boolean(summaryPrefs?.showDemographics) ||
    (mapPrefs ? DEMOGRAPHICS_DEPENDENT_METRICS.has(mapPrefs.colorApproach) : false) ||
    (scatterPrefs ? DEMOGRAPHICS_DEPENDENT_METRICS.has(scatterPrefs.scatterXAxis) || DEMOGRAPHICS_DEPENDENT_METRICS.has(scatterPrefs.scatterYAxis) : false);

  const includeAbsentee =
    displayType === "table" ||
    Boolean(summaryPrefs?.showAbsentee) ||
    (displayType === "scatter" &&
      Boolean(scatterPrefs && (ABSENTEE_METRICS.has(scatterPrefs.scatterXAxis) || ABSENTEE_METRICS.has(scatterPrefs.scatterYAxis)))) ||
    (displayType === "map" &&
      Boolean(mapPrefs && (mapPrefs.elevationApproach !== "none" || ABSENTEE_METRICS.has(mapPrefs.colorApproach) || mapPrefs.turnoutFilter?.enabled)));

  return (
    <ElectionDataProvider
      isCountyLevel={isCountyLevel}
      countyFilter={countyFilter}
      includeDemographics={includeDemographics}
      includeAbsentee={includeAbsentee}
      enabled={enabled}
    >
      {children}
    </ElectionDataProvider>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams({ strict: false });
  const search = useSearch({ strict: false });

  const countyFilter = decodeCountyParam(params.county);
  const levelParam = search?.level;
  const isCountyLevelInitial = levelParam ? levelParam === "county" : !countyFilter;

  const hideWelcomeParam = search?.hideWelcome;

  const displayType = getDisplayTypeFromPathname(location.pathname);

  const [activeSelection, updateActiveSelectionState] = useState<string | null>(countyFilter);
  const [userHasSetLevel, updateUserHasSetLevel] = useState(!isCountyLevelInitial);
  const [isCountyLevel, updateIsCountyLevel] = useState(isCountyLevelInitial);

  const updateActiveSelection = useCallback((selection: string | null) => {
    updateActiveSelectionState(selection);
    const elementRegionSummary = document.getElementById("regionSummaryName");
    if (elementRegionSummary) elementRegionSummary.scrollIntoView(true);
  }, []);

  const handleClearCountyFilter = useCallback(() => {
    updateActiveSelectionState(null);
    updateIsCountyLevel(true);
    updateUserHasSetLevel(true);
    void navigate({ to: buildViewPath(displayType), search: true });
  }, [displayType, navigate]);

  const isHydrated = useIsHydrated();
  const hasDismissedWelcome = useSyncExternalStore(
    subscribeNoop,
    () => Boolean(localStorage.getItem("welcomeShown")),
    () => false,
  );
  const dataEnabled = !(displayType === "table" && Boolean(countyFilter)) || isHydrated;
  const [showOptions, updateShowOptions] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const showWelcome = !welcomeDismissed && !hasDismissedWelcome && hideWelcomeParam !== "true";
  const updateShowWelcome = useCallback((show: boolean) => {
    setWelcomeDismissed(!show);
  }, []);
  const [searchOpen, setSearchOpen] = useState(false);
  const [hasMountedSearch, setHasMountedSearch] = useState(false);

  // Global Cmd+K / Ctrl+K listener before LocationSearchDialog chunk is loaded
  useEffect(() => {
    if (hasMountedSearch) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setHasMountedSearch(true);
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasMountedSearch]);

  const handleOpenSearch = useCallback(() => {
    setHasMountedSearch(true);
    setSearchOpen(true);
  }, []);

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
            <DashboardDataBridge isCountyLevel={isCountyLevel} countyFilter={countyFilter} displayType={displayType} enabled={dataEnabled}>
              <VoterSelectionProvider value={selectionContextValue}>
                <div className="grid w-full grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] md:h-screen">
                  <Navigation
                    displayType={displayType}
                    showOptions={showOptions}
                    updateShowOptions={updateShowOptions}
                    onClearCountyFilter={handleClearCountyFilter}
                    onOpenSearch={handleOpenSearch}
                  />
                  {hasMountedSearch && (
                    <Suspense fallback={null}>
                      <LocationSearchDialog
                        open={searchOpen}
                        onOpenChange={setSearchOpen}
                        displayType={displayType}
                        countyFilter={countyFilter}
                        onClearCountyFilter={handleClearCountyFilter}
                      />
                    </Suspense>
                  )}
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] md:h-full">
                    <main className={displayType === "table" && !showOptions ? "col-span-full overflow-auto" : "min-h-[60vh] md:col-span-2 md:h-full"}>
                      {children}
                    </main>
                    {(displayType !== "table" || showOptions) && (
                      <aside aria-label="Election summary and options" className="p-4 md:col-span-1 md:overflow-y-auto">
                        {showWelcome && <WelcomeText updateShowWelcome={updateShowWelcome} countyFilter={countyFilter} />}
                        {(showOptions || showWelcome) && (
                          <Suspense fallback={null}>
                            <VoteMapOptions updateShowOptions={updateShowOptions} displayType={displayType} />
                          </Suspense>
                        )}
                        <Suspense fallback={<div>Loading...</div>}>
                          <VotesSummary countyFilter={countyFilter} />
                        </Suspense>
                      </aside>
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
