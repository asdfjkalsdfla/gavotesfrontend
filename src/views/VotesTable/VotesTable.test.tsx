// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import path from "node:path";
import { it, describe, vi, beforeEach, afterEach } from "vitest";
import { render, fireEvent, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import VotesTable from "./index";
import { ElectionSelectionContext } from "@/context/ElectionSelectionContext";
import { ElectionDataProvider } from "@/context/ElectionDataProvider";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({
    children,
    to,
    search: _search,
    ...props
  }: {
    children?: ReactElement | string;
    to?: string;
    search?: unknown;
    className?: string;
    onClick?: () => void;
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

const MOCK_STATIC_DIR = path.resolve(import.meta.dirname, "../../mocks/static");

const loadFixture = (relativePath: string): string => {
  return readFileSync(path.join(MOCK_STATIC_DIR, relativePath), "utf-8");
};

const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

const renderWithProviders = (component: ReactElement) => {
  const queryClient = createTestQueryClient();
  return render(<QueryClientProvider client={queryClient}>{component}</QueryClientProvider>);
};

const electionSelectionValue = {
  absenteeElectionCurrentID: "2022_general",
  absenteeElectionBaseID: "2022_general",
  updateAbsenteeElectionCurrentID: () => {},
  updateAbsenteeElectionBaseID: () => {},
  resultsElectionRaceCurrentID: "2022_general||US Senate",
  resultsElectionRacePreviousID: "2020_general||President of the United States",
  updateResultsElectionRaceCurrentID: () => {},
  updateResultsElectionRacePreviousID: () => {},
};

describe("Votes Table", () => {
  beforeEach(() => {
    vi.spyOn(global, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      const match = url.match(/static\/((?:absentee|electionResults)\/[^?]+)$/);
      if (match) {
        return new Response(loadFixture(match[1]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("demographics-county-2024.json") || url.includes("demographics-state-2024.json")) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("Not Found", { status: 404 });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders without crashing", async () => {
    renderWithProviders(
      <ElectionSelectionContext.Provider value={electionSelectionValue}>
        <ElectionDataProvider isCountyLevel={true} countyFilter={undefined}>
          <VotesTable isCountyLevel={true} countyFilter={null} updateIsCountyLevel={() => {}} updateActiveSelection={() => {}} />
        </ElectionDataProvider>
      </ElectionSelectionContext.Provider>,
    );
    await waitFor(() => screen.getByText("State of Georgia"));
  });

  it("Show columns displayed", async () => {
    renderWithProviders(
      <ElectionSelectionContext.Provider value={electionSelectionValue}>
        <ElectionDataProvider isCountyLevel={true} countyFilter={undefined}>
          <VotesTable isCountyLevel={true} countyFilter={null} updateIsCountyLevel={() => {}} updateActiveSelection={() => {}} />
        </ElectionDataProvider>
      </ElectionSelectionContext.Provider>,
    );
    await waitFor(() => screen.getByText("State of Georgia"));
    const settingsButton = await screen.findByTestId("dataElementSettings");
    fireEvent.click(settingsButton);
    await waitFor(() => screen.getByText("Asian %"));
  });
});
