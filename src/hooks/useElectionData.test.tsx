// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { useElectionData } from "./useElectionData";
import type { Election, ElectionRace } from "../lib/electionResults/types";

const mockElectionCurrent: Election = {
  name: "2026_general",
  label: "2026 General",
  date: "2026-11-03",
  isCurrentElection: true,
  races: [{ name: "Governor", republican: "Jackson", democratic: "Lance Bottoms" }],
};

const mockElectionBase: Election = {
  name: "2022_general",
  label: "2022 General",
  date: "2022-11-08",
  isCurrentElection: false,
  races: [{ name: "Governor", republican: "Kemp", democratic: "Abrams" }],
};

const mockRaceCurrent: ElectionRace = {
  name: "Governor",
  republican: "Jackson",
  democratic: "Lance Bottoms",
  election: mockElectionCurrent,
};

const mockRacePrevious: ElectionRace = {
  name: "Governor",
  republican: "Kemp",
  democratic: "Abrams",
  election: mockElectionBase,
};

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  return ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};

describe("useElectionData Hook", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads and populates absentee data even when election results return 404 (upcoming election)", async () => {
    const mockAbsenteeData = [
      {
        county: "FULTON",
        votesByDay: [{ DaysFromElection: -10, DateDT: "2026-10-24", votesToDate: 5000, votesOnDate: 500 }],
        lastUpdated: "2026-10-24T12:00:00Z",
      },
    ];

    const mockBaseAbsenteeData = [
      {
        county: "FULTON",
        votesByDay: [{ DaysFromElection: -10, DateDT: "2022-10-29", votesToDate: 4500, votesOnDate: 450 }],
        lastUpdated: "2022-10-29T12:00:00Z",
      },
    ];

    // Mock fetch to return absentee data, but 404 for election results
    vi.spyOn(global, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("absenteeSummary-2026_general-county.json")) {
        return new Response(JSON.stringify(mockAbsenteeData), { status: 200 });
      }
      if (url.includes("absenteeSummary-2022_general-county.json")) {
        return new Response(JSON.stringify(mockBaseAbsenteeData), { status: 200 });
      }
      if (url.includes("electionResultsSummary-2026_general-county.json")) {
        // 404 because election has not taken place yet!
        return new Response("Not Found", { status: 404 });
      }
      if (url.includes("demographics-county-2024.json")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    });

    const { result } = renderHook(
      () =>
        useElectionData({
          absenteeElectionCurrent: mockElectionCurrent,
          absenteeElectionBase: mockElectionBase,
          resultsElectionRaceCurrent: mockRaceCurrent,
          resultsElectionRacePrevious: mockRacePrevious,
          level: "county",
          isCountyLevel: true,
          enabled: true,
        }),
      { wrapper: createWrapper() },
    );

    // Wait until data is populated
    await waitFor(() => {
      expect(result.current.data.size).toBeGreaterThan(0);
    });

    expect(result.current.isError).toBe(false);
    const fulton = result.current.data.get("FULTON");
    expect(fulton).toBeDefined();
    expect(fulton?.CTYNAME).toBe("FULTON");
    expect(fulton?.absenteeCurrent?.totalAbsenteeVotes).toBe(5000);
    expect(fulton?.absenteeBase?.totalAbsenteeVotes).toBe(4500);
    expect(fulton?.absenteeBallotComparison).toBeDefined();
    // Election results should be undefined without crashing the hook
    expect(fulton?.electionResultsCurrent).toBeUndefined();
    expect(fulton?.electionResultsComparison).toBeUndefined();
  });

  it("does not fetch or process when enabled is false", () => {
    const fetchSpy = vi.spyOn(global, "fetch");

    const { result } = renderHook(
      () =>
        useElectionData({
          absenteeElectionCurrent: mockElectionCurrent,
          absenteeElectionBase: mockElectionBase,
          resultsElectionRaceCurrent: mockRaceCurrent,
          resultsElectionRacePrevious: mockRacePrevious,
          level: "precinct",
          isCountyLevel: false,
          enabled: false,
        }),
      { wrapper: createWrapper() },
    );

    expect(result.current.data.size).toBe(0);
    expect(result.current.isLoading).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("applies targetDaysOut to comparison for precincts missing latest day data", async () => {
    const mockAbsenteeData = [
      {
        county: "FULTON",
        precinct: "01A",
        // Precinct only reported up to Day -28
        votesByDay: [{ DaysFromElection: -28, DateDT: "2026-10-06", votesToDate: 100, votesOnDate: 100 }],
        lastUpdated: "2026-10-06T12:00:00Z",
      },
    ];

    const mockBaseAbsenteeData = [
      {
        county: "FULTON",
        precinct: "01A",
        // Baseline has 80 votes on Day -28 and 150 votes on Day -25
        votesByDay: [
          { DaysFromElection: -28, DateDT: "2022-10-11", votesToDate: 80, votesOnDate: 80 },
          { DaysFromElection: -25, DateDT: "2022-10-14", votesToDate: 150, votesOnDate: 70 },
        ],
        lastUpdated: "2022-10-14T12:00:00Z",
      },
    ];

    vi.spyOn(global, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("absenteeSummary-2026_general-precinct.json")) {
        return new Response(JSON.stringify(mockAbsenteeData), { status: 200 });
      }
      if (url.includes("absenteeSummary-2022_general-precinct.json")) {
        return new Response(JSON.stringify(mockBaseAbsenteeData), { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    });

    const { result } = renderHook(
      () =>
        useElectionData({
          absenteeElectionCurrent: mockElectionCurrent,
          absenteeElectionBase: mockElectionBase,
          resultsElectionRaceCurrent: null,
          resultsElectionRacePrevious: null,
          level: "precinct",
          isCountyLevel: false,
          enabled: true,
          targetDaysOut: -25,
        }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current.data.size).toBeGreaterThan(0);
    });

    const precinctRow = result.current.data.get("FULTON##01A");
    expect(precinctRow).toBeDefined();
    // Baseline votes should be queried as of Day -25 (150 votes, not Day -28's 80 votes)
    expect(precinctRow?.absenteeBallotComparison?.previousVotesSameDay).toBe(150);
  });

  it("retains previous combined election results while fetching a newly selected election (prevents colorless flash)", async () => {
    const election2024: Election = {
      name: "2024_general",
      label: "2024 General",
      date: "2024-11-05",
      isCurrentElection: false,
      races: [{ name: "President", republican: "Trump", democratic: "Harris" }],
    };
    const race2024: ElectionRace = {
      name: "President",
      republican: "Trump",
      democratic: "Harris",
      election: election2024,
    };
    const election2020: Election = {
      name: "2020_general",
      label: "2020 General",
      date: "2020-11-03",
      isCurrentElection: false,
      races: [{ name: "President", republican: "Trump", democratic: "Biden" }],
    };
    const race2020: ElectionRace = {
      name: "President",
      republican: "Trump",
      democratic: "Biden",
      election: election2020,
    };

    const mockAbsenteeCurrent = [{ county: "FULTON", votesByDay: [{ DaysFromElection: -10, DateDT: "2026-10-24", votesToDate: 5000, votesOnDate: 500 }] }];
    const mockAbsenteeBase = [{ county: "FULTON", votesByDay: [{ DaysFromElection: -10, DateDT: "2022-10-29", votesToDate: 4000, votesOnDate: 400 }] }];
    const mockResults2024 = [
      {
        county: "FULTON",
        races: [{ race: "President", democratic: 360000, republican: 140000 }],
      },
    ];
    const mockResults2020 = [
      {
        county: "FULTON",
        races: [{ race: "President", democratic: 380000, republican: 137000 }],
      },
    ];

    let resolve2020Fetch!: (res: Response) => void;
    const pending2020Promise = new Promise<Response>((resolve) => {
      resolve2020Fetch = resolve;
    });

    vi.spyOn(global, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("absenteeSummary-2026_general-county.json")) {
        return new Response(JSON.stringify(mockAbsenteeCurrent), { status: 200 });
      }
      if (url.includes("absenteeSummary-2022_general-county.json")) {
        return new Response(JSON.stringify(mockAbsenteeBase), { status: 200 });
      }
      if (url.includes("electionResultsSummary-2024_general-county.json")) {
        return new Response(JSON.stringify(mockResults2024), { status: 200 });
      }
      if (url.includes("electionResultsSummary-2020_general-county.json")) {
        return pending2020Promise;
      }
      if (url.includes("demographics-county-2024.json")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    });

    const { result, rerender } = renderHook(
      ({ currentRace }: { currentRace: ElectionRace }) =>
        useElectionData({
          absenteeElectionCurrent: mockElectionCurrent,
          absenteeElectionBase: mockElectionBase,
          resultsElectionRaceCurrent: currentRace,
          resultsElectionRacePrevious: null,
          level: "county",
          isCountyLevel: true,
          enabled: true,
        }),
      {
        initialProps: { currentRace: race2024 },
        wrapper: createWrapper(),
      },
    );

    await waitFor(() => {
      expect(result.current.data.get("FULTON")?.electionResultsCurrent?.democratic).toBe(360000);
      expect(result.current.data.get("FULTON")?.absenteeBallotComparison).toBeDefined();
    });

    const settledBeforeSwitch = result.current.data;

    // Switch to 2020 while the 2020 JSON request is still pending
    rerender({ currentRace: race2020 });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(true);
    });

    // Previous complete dataset must remain visible (no undefined electionResultsCurrent flash)
    expect(result.current.data).toBe(settledBeforeSwitch);
    expect(result.current.data.get("FULTON")?.electionResultsCurrent?.democratic).toBe(360000);
    expect(result.current.data.get("FULTON")?.absenteeBallotComparison).toBeDefined();

    // Resolve the 2020 fetch and confirm atomic transition to new election results
    resolve2020Fetch(new Response(JSON.stringify(mockResults2020), { status: 200 }));

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
      expect(result.current.data.get("FULTON")?.electionResultsCurrent?.democratic).toBe(380000);
    });
    expect(result.current.data.get("FULTON")?.absenteeBallotComparison).toBeDefined();
  });

  it("fetches per-county precinct slices when countyFilter is set and falls back to statewide on 404/403", async () => {
    const requestedUrls: string[] = [];
    const mockCountyPrecinctResults = [
      {
        county: "BEN HILL",
        precinct: "EAST",
        races: [{ race: "President", democratic: 410, republican: 820 }],
      },
    ];
    const mockStatewidePrecinctDemographics = [
      {
        id: "BEN HILL##EAST",
        county: "BEN HILL",
        precinct: "EAST",
        pop: 2000,
        vap: 1500,
      },
    ];

    vi.spyOn(global, "fetch").mockImplementation((input) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes("/byCounty/electionResultsSummary-2024_general-precinct-BEN%20HILL.json")) {
        return Promise.resolve(new Response(JSON.stringify(mockCountyPrecinctResults), { status: 200 }));
      }
      if (url.includes("/byCounty/demographics-precinct-2024-BEN%20HILL.json")) {
        // Simulate S3 OAC 403 before backend upload to verify graceful fallback
        return Promise.resolve(new Response(null, { status: 403, statusText: "Forbidden" }));
      }
      if (url.endsWith("static/demographics/demographics-precinct-2024.json")) {
        return Promise.resolve(new Response(JSON.stringify(mockStatewidePrecinctDemographics), { status: 200 }));
      }
      return Promise.resolve(new Response(null, { status: 404, statusText: "Not Found" }));
    });

    const race2024 = {
      name: "President",
      democratic: "Harris",
      republican: "Trump",
      election: { name: "2024_general", label: "2024 General", date: "2024-11-05", races: [] },
    };

    const { result } = renderHook(
      () =>
        useElectionData({
          absenteeElectionCurrent: null,
          absenteeElectionBase: null,
          resultsElectionRaceCurrent: race2024,
          resultsElectionRacePrevious: null,
          level: "precinct",
          isCountyLevel: false,
          enabled: true,
          includeAbsentee: false,
          includeDemographics: true,
          countyFilter: "BEN HILL",
        }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      const row = result.current.data.get("BEN HILL##EAST");
      expect(row?.electionResultsCurrent?.democratic).toBe(410);
      expect(row?.demographics?.total).toBe(2000);
    });

    expect(requestedUrls.some((u) => u.includes("/byCounty/electionResultsSummary-2024_general-precinct-BEN%20HILL.json"))).toBe(true);
    expect(requestedUrls.some((u) => u.includes("/byCounty/demographics-precinct-2024-BEN%20HILL.json"))).toBe(true);
    expect(requestedUrls.some((u) => u.endsWith("static/demographics/demographics-precinct-2024.json"))).toBe(true);
  });
});
