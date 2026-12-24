// @vitest-environment jsdom
import React, { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import VotesScatterPlot from "./index";
import { ElectionDataContext } from "../../context/ElectionDataProvider.tsx";
import { ElectionSelectionContextProvider } from "../../context/ElectionSelectionContext.tsx";
import { ScatterContext, ScatterPlotPreferenceContextProvider } from "./PreferenceContext.tsx";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type CombinedElectionRow from "../../lib/electionResults/CombinedElectionRow.ts";

vi.mock("@tanstack/react-router", () => ({
  useSearch: () => ({}),
  useLocation: () => ({ pathname: "/scatter" }),
  useParams: () => ({}),
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

// Mock resize observer
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const createMockElectionContext = (locationResults = new Map<string, CombinedElectionRow>()) => ({
  elections: [],
  statewideResults: { id: "GA", CTYNAME: "Georgia" } as CombinedElectionRow,
  locationResults,
  countyResults: new Map<string, CombinedElectionRow>(),
  isLoading: false,
  isError: false,
  error: null,
});

describe("VotesScatterPlot", () => {
  it("renders without crashing on initial mount with empty dataset", () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ElectionSelectionContextProvider>
          <ElectionDataContext.Provider value={createMockElectionContext(new Map())}>
            <ScatterPlotPreferenceContextProvider>
              <VotesScatterPlot isCountyLevel={true} updateActiveHover={() => {}} updateActiveSelection={() => {}} />
            </ScatterPlotPreferenceContextProvider>
          </ElectionDataContext.Provider>
        </ElectionSelectionContextProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByTestId("scatterPlot")).toBeDefined();
    expect(screen.queryByTestId("regressionStats")).toBeNull();
  });

  it("handles transitions between county and precinct levels without infinite re-renders", () => {
    const queryClient = new QueryClient();
    function DynamicWrapper() {
      const [isCounty, setIsCounty] = useState(true);
      return (
        <div>
          <button type="button" onClick={() => setIsCounty(!isCounty)}>
            Toggle Level
          </button>
          <VotesScatterPlot isCountyLevel={isCounty} updateActiveHover={() => {}} updateActiveSelection={() => {}} />
        </div>
      );
    }

    render(
      <QueryClientProvider client={queryClient}>
        <ElectionSelectionContextProvider>
          <ElectionDataContext.Provider value={createMockElectionContext(new Map())}>
            <ScatterPlotPreferenceContextProvider>
              <DynamicWrapper />
            </ScatterPlotPreferenceContextProvider>
          </ElectionDataContext.Provider>
        </ElectionSelectionContextProvider>
      </QueryClientProvider>,
    );

    const toggleButton = screen.getByText("Toggle Level");
    fireEvent.click(toggleButton);
    expect(screen.getByTestId("scatterPlot")).toBeDefined();
  });

  it("handles axis metric changes from context cleanly", () => {
    const queryClient = new QueryClient();

    function ContextConsumer() {
      const ctx = React.useContext(ScatterContext);
      return (
        <div>
          <button type="button" onClick={() => ctx?.updateScatterXAxis("whitePer")}>
            Change Axis
          </button>
          <VotesScatterPlot isCountyLevel={true} updateActiveHover={() => {}} updateActiveSelection={() => {}} />
        </div>
      );
    }

    render(
      <QueryClientProvider client={queryClient}>
        <ElectionSelectionContextProvider>
          <ElectionDataContext.Provider value={createMockElectionContext(new Map())}>
            <ScatterPlotPreferenceContextProvider>
              <ContextConsumer />
            </ScatterPlotPreferenceContextProvider>
          </ElectionDataContext.Provider>
        </ElectionSelectionContextProvider>
      </QueryClientProvider>,
    );

    const changeAxisButton = screen.getByText("Change Axis");
    fireEvent.click(changeAxisButton);
    expect(screen.getByTestId("scatterPlot")).toBeDefined();
  });

  it("renders with populated election data and regression line", () => {
    const mockData = new Map<string, CombinedElectionRow>([
      [
        "FULTON",
        {
          id: "FULTON",
          CTYNAME: "Fulton",
          electionResultsCurrent: { perDemocratic: 0.725, perRepublican: 0.275, totalVotes: 500000 },
          absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.2 },
          demographics: { collegePer: 0.56, whitePer: 0.39 },
        } as unknown as CombinedElectionRow,
      ],
      [
        "GWINNETT",
        {
          id: "GWINNETT",
          CTYNAME: "Gwinnett",
          electionResultsCurrent: { perDemocratic: 0.588, perRepublican: 0.412, totalVotes: 380000 },
          absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 0.9 },
          demographics: { collegePer: 0.39, whitePer: 0.33 },
        } as unknown as CombinedElectionRow,
      ],
    ]);

    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ElectionSelectionContextProvider>
          <ElectionDataContext.Provider value={createMockElectionContext(mockData)}>
            <ScatterPlotPreferenceContextProvider>
              <VotesScatterPlot isCountyLevel={true} updateActiveHover={() => {}} updateActiveSelection={() => {}} />
            </ScatterPlotPreferenceContextProvider>
          </ElectionDataContext.Provider>
        </ElectionSelectionContextProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByTestId("scatterPlot")).toBeDefined();
    const statsBadge = screen.getByTestId("regressionStats");
    expect(statsBadge.textContent).toContain("Vote-Weighted Fit");
    expect(statsBadge.textContent).toContain("R² = 1.00");
    expect(statsBadge.textContent).toContain("r = +1.00");
    expect(statsBadge.textContent).toContain("n = 2 counties");
  });

  it("handles double-click zoom reset interaction", () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ElectionSelectionContextProvider>
          <ElectionDataContext.Provider value={createMockElectionContext(new Map())}>
            <ScatterPlotPreferenceContextProvider>
              <VotesScatterPlot isCountyLevel={true} updateActiveHover={() => {}} updateActiveSelection={() => {}} />
            </ScatterPlotPreferenceContextProvider>
          </ElectionDataContext.Provider>
        </ElectionSelectionContextProvider>
      </QueryClientProvider>,
    );

    const scatterPlot = screen.getByTestId("scatterPlot");
    fireEvent.doubleClick(scatterPlot.firstChild as Element);
    expect(screen.getByTestId("scatterPlot")).toBeDefined();
  });
});
