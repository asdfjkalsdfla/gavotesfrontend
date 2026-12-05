import React, { useState, lazy, Suspense } from "react";
import { useParams, useSearch, useLocation, Link } from "@tanstack/react-router";
import Navigation from "../Navigation.jsx";
import WelcomeText from "../WelcomeText.jsx";
import VotesSummary from "../views/VotesSummary/index.jsx";

const VoteMapOptions = lazy(() => import("../views/VoteMapOptions.jsx"));
import { ElectionSelectionContextProvider } from "../context/ElectionSelectionContext.tsx";
import { ElectionDataProvider } from "../context/ElectionDataProvider.tsx";
import { ScatterPlotPreferenceContextProvider } from "../views/VotesScatter/PreferenceContext.tsx";
import { MapsPreferenceContextProvider } from "../views/VotesMap/PreferenceContext.tsx";
import { SummaryPreferenceContextProvider } from "../views/VotesSummary/PreferenceContext.tsx";
import { VoterSelectionProvider } from "../context/VoterSelectionContext.tsx";

export default function AppLayout({ children }) {
  const location = useLocation();
  const params = useParams({ strict: false });
  const search = useSearch({ strict: false });

  // Get county from URL params if it exists
  const countyFilter = params.county ? decodeURIComponent(params.county) : null;
  const levelParam = search?.level;
  const isCountyLevelInitial = levelParam ? levelParam === "county" : !countyFilter;

  // only show welcome when it's not been shown before
  const welcomeMessageShown = localStorage.getItem("welcomeShown");
  const hideWelcomeParam = search?.hideWelcome;
  const showWelcomeOnLoad = !(hideWelcomeParam === "true" || welcomeMessageShown);

  // hide the options parameter?
  // const hideOptionsParam = search?.hideOptions;
  const showOptionsOnLoad = false;

  // Determine display type from current route
  const getDisplayType = () => {
    const pathname = location.pathname;
    if (pathname.endsWith("/scatter") || pathname === "/scatter") return "scatter";
    if (pathname.endsWith("/table") || pathname === "/table") return "table";
    return "map"; // default for /maps or root
  };

  const displayType = getDisplayType();

  // **************************************************
  // Active Data Point State (moved from individual pages)
  // **************************************************
  const [activeHover, updateActiveHover] = useState(null);
  const [activeSelection, updateActiveSelectionState] = useState(countyFilter);
  const [userHasSetLevel, updateUserHasSetLevel] = useState(!isCountyLevelInitial);
  const [isCountyLevel, updateIsCountyLevel] = useState(isCountyLevelInitial);

  const updateActiveSelection = (activeSelection) => {
    updateActiveSelectionState(activeSelection);
    const elementRegionSummary = document.getElementById("regionSummaryName");
    if (elementRegionSummary) elementRegionSummary.scrollIntoView(true);
  };

  // ************************************************
  // Basic UI Events / Controls
  // ************************************************
  const [showOptions, updateShowOptions] = useState(showOptionsOnLoad);
  const [showWelcome, updateShowWelcome] = useState(showWelcomeOnLoad);

  // Create the summary component here instead of in each page
  const summaryComponent = (
    <Suspense fallback={<div>Loading...</div>}>
      <VotesSummary
        activeSelection={activeSelection}
        updateActiveSelection={updateActiveSelection}
        activeHover={activeHover}
        isCountyLevel={isCountyLevel}
        countyFilter={countyFilter}
        updateUserHasSetLevel={updateUserHasSetLevel}
        updateIsCountyLevel={updateIsCountyLevel}
      />
    </Suspense>
  );

  return (
    <ElectionSelectionContextProvider>
      <MapsPreferenceContextProvider>
        <ScatterPlotPreferenceContextProvider>
          <SummaryPreferenceContextProvider>
            <ElectionDataProvider isCountyLevel={isCountyLevel} countyFilter={countyFilter} displayType={displayType}>
              <div className="grid grid-cols-[100vw] grid-rows-[auto_minmax(0,1fr)] md:h-screen">
                <header className="col-start-1 z-[999] bg-slate-950 py-2 px-5 h-auto top-0 text-white text-lg leading-5 [&_img]:inline [&_svg]:inline">
                  <nav className="mx-auto h-full flex items-center justify-between" aria-label="Global">
                    <div className="flex lg:flex-1">
                      <Link to="/" className="inline-flex items-center">
                        <span className="pr-3">
                          <img src="peach.webp" height="20px" width="20px" alt="Georgia peach logo" />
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
                    <VoterSelectionProvider
                      value={{
                        isCountyLevel,
                        updateActiveSelection,
                        updateActiveHover,
                        activeHover,
                        activeSelection,
                        userHasSetLevel,
                        updateIsCountyLevel,
                      }}
                    >
                      {children}
                    </VoterSelectionProvider>
                  </div>
                  {(displayType !== "table" || showOptions) && (
                    <div className="p-4 md:col-span-1 md:overflow-y-auto">
                      {showWelcome && (
                        <>
                          <WelcomeText updateShowWelcome={updateShowWelcome} />
                        </>
                      )}
                      {(showOptions || showWelcome) && (
                        <Suspense fallback={null}>
                          <VoteMapOptions updateShowOptions={updateShowOptions} displayType={displayType} />
                        </Suspense>
                      )}
                      {summaryComponent}
                    </div>
                  )}
                </div>
              </div>
            </ElectionDataProvider>
          </SummaryPreferenceContextProvider>
        </ScatterPlotPreferenceContextProvider>
      </MapsPreferenceContextProvider>
    </ElectionSelectionContextProvider>
  );
}
