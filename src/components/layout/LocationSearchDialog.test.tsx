// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import LocationSearchDialog from "./LocationSearchDialog";
import { ElectionDataContext } from "@/context/ElectionDataProvider";
import { VoterSelectionProvider } from "@/context/VoterSelectionContext";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";

const mockNavigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
}));

// cmdk uses ResizeObserver and scrollIntoView internally
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.HTMLElement.prototype.scrollIntoView = vi.fn();

const createCountyMap = () =>
  new Map<string, CombinedElectionRow>([
    [
      "COBB",
      {
        id: "COBB",
        CTYNAME: "COBB",
        electionResultsCurrent: { perDemocratic: 0.56 },
      } as unknown as CombinedElectionRow,
    ],
    [
      "FULTON",
      {
        id: "FULTON",
        CTYNAME: "FULTON",
        electionResultsCurrent: { perDemocratic: 0.72 },
      } as unknown as CombinedElectionRow,
    ],
  ]);

describe("LocationSearchDialog", () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify([
          { county: "FULTON", precinct: "01A", races: [] },
          { county: "COBB", precinct: "MARIETTA 1A", races: [] },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("toggles via Cmd+K shortcut", () => {
    const onOpenChange = vi.fn();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <ElectionDataContext.Provider
          value={{
            elections: [],
            statewideResults: { id: "", CTYNAME: "" },
            locationResults: createCountyMap(),
            countyResults: createCountyMap(),
            isLoading: false,
            isError: false,
            error: null,
          }}
        >
          <VoterSelectionProvider
            value={{
              isCountyLevel: true,
              activeSelection: null,
              userHasSetLevel: false,
              updateActiveSelection: vi.fn(),
              updateIsCountyLevel: vi.fn(),
              updateUserHasSetLevel: vi.fn(),
            }}
            activeHover={null}
            updateActiveHover={vi.fn()}
          >
            <LocationSearchDialog open={false} onOpenChange={onOpenChange} displayType="map" countyFilter={null} onClearCountyFilter={vi.fn()} />
          </VoterSelectionProvider>
        </ElectionDataContext.Provider>
      </QueryClientProvider>,
    );

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(onOpenChange).toHaveBeenCalledWith(true);
  });

  it("searches counties and precincts and navigates when selecting a precinct", async () => {
    const onOpenChange = vi.fn();
    const updateActiveSelection = vi.fn();
    const updateIsCountyLevel = vi.fn();
    const updateUserHasSetLevel = vi.fn();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={queryClient}>
        <ElectionDataContext.Provider
          value={{
            elections: [],
            statewideResults: { id: "", CTYNAME: "" },
            locationResults: createCountyMap(),
            countyResults: createCountyMap(),
            isLoading: false,
            isError: false,
            error: null,
          }}
        >
          <VoterSelectionProvider
            value={{
              isCountyLevel: true,
              activeSelection: null,
              userHasSetLevel: false,
              updateActiveSelection,
              updateIsCountyLevel,
              updateUserHasSetLevel,
            }}
            activeHover={null}
            updateActiveHover={vi.fn()}
          >
            <LocationSearchDialog open={true} onOpenChange={onOpenChange} displayType="map" countyFilter={null} onClearCountyFilter={vi.fn()} />
          </VoterSelectionProvider>
        </ElectionDataContext.Provider>
      </QueryClientProvider>,
    );

    const input = await screen.findByPlaceholderText(/Search counties or precincts/i);
    fireEvent.change(input, { target: { value: "cobb marietta" } });

    const precinctItem = await waitFor(() => screen.getByRole("option", { name: /COBB\s*—\s*MARIETTA 1A/i }));
    fireEvent.click(precinctItem);

    expect(updateActiveSelection).toHaveBeenCalledWith("COBB##MARIETTA 1A");
    expect(updateIsCountyLevel).toHaveBeenCalledWith(false);
    expect(updateUserHasSetLevel).toHaveBeenCalledWith(true);
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/counties/COBB/maps", search: true });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
