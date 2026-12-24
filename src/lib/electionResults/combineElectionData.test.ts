import { describe, it, expect } from "vitest";
import { combineElectionData } from "./combineElectionData";
import type { Election, ElectionRace } from "./types";

const mockElection2024: Election = {
  name: "2024_general",
  label: "2024 General",
  date: "2024-11-05",
  isCurrentElection: false,
  races: [{ name: "President", republican: "Trump", democratic: "Harris" }],
};

const mockElection2020: Election = {
  name: "2020_general",
  label: "2020 General",
  date: "2020-11-03",
  isCurrentElection: false,
  races: [{ name: "President", republican: "Trump", democratic: "Biden" }],
};

const raceCurrent: ElectionRace = {
  name: "President",
  republican: "Trump",
  democratic: "Harris",
  election: mockElection2024,
};

const racePrevious: ElectionRace = {
  name: "President",
  republican: "Trump",
  democratic: "Biden",
  election: mockElection2020,
};

describe("combineElectionData", () => {
  it("returns an empty map when no datasets have arrived", () => {
    const result = combineElectionData({
      isCountyLevel: true,
      resultsElectionRaceCurrent: raceCurrent,
      resultsElectionRacePrevious: racePrevious,
    });
    expect(result.size).toBe(0);
  });

  it("filters out FAKECOUNTY and combines election results, comparisons, demographics, and lastUpdated", () => {
    const result = combineElectionData({
      isCountyLevel: true,
      resultsElectionRaceCurrent: raceCurrent,
      resultsElectionRacePrevious: racePrevious,
      electionResultsCurrentJSON: [
        {
          county: "FAKECOUNTY",
          lastUpdated: "2024-11-06T00:00:00Z",
          races: [{ race: "President", republican: 100, democratic: 100, other: 0 }],
        },
        {
          county: "FULTON",
          lastUpdated: "2024-11-06T12:00:00Z",
          races: [{ race: "President", republican: 300, democratic: 700, other: 0 }],
        },
      ],
      electionResultBaseJSON: [
        {
          county: "FULTON",
          races: [{ race: "President", republican: 250, democratic: 650, other: 0 }],
        },
      ],
      absenteeCurrentJSON: [
        {
          county: "FULTON",
          lastUpdated: "2024-11-04T12:00:00Z",
          votesByDay: [{ DaysFromElection: -2, DateDT: "2024-11-03", votesToDate: 400, votesOnDate: 50 }],
        },
      ],
      absenteeBaseJSON: [
        {
          county: "FULTON",
          votesByDay: [{ DaysFromElection: -2, DateDT: "2020-11-01", votesToDate: 350, votesOnDate: 40 }],
        },
      ],
      demographicsJSON: [
        {
          id: "FULTON",
          county: "FULTON",
          pop: 1000,
          vap: 800,
          white: 400,
          black: 400,
          asian: 100,
          hispanic: 100,
          other: 0,
          eduPop25Plus: 700,
          college: 350,
          medianIncome: 85000,
        },
      ],
    });

    expect(result.has("FAKECOUNTY")).toBe(false);
    const fulton = result.get("FULTON");
    expect(fulton).toBeDefined();
    expect(fulton?.electionResultsCurrent?.totalVotes).toBe(1000);
    expect(fulton?.electionResultsCurrent?.estVapTurnout).toBeCloseTo(1000 / 800);
    expect(fulton?.electionResultsBase?.totalVotes).toBe(900);
    expect(fulton?.electionResultsBase?.estVapTurnout).toBeCloseTo(900 / 800);
    expect(fulton?.electionResultsComparison).toBeDefined();
    expect(fulton?.absenteeBallotComparison?.previousVotesSameDay).toBe(350);
    expect(fulton?.demographics?.whitePer).toBeCloseTo(0.4);
    expect(fulton?.lastUpdated).toBe("2024-11-06T12:00:00Z");
  });

  it("uses composite county##precinct keys at precinct level and applies explicit targetDaysOut", () => {
    const result = combineElectionData({
      isCountyLevel: false,
      resultsElectionRaceCurrent: null,
      resultsElectionRacePrevious: null,
      targetDaysOut: -5,
      absenteeCurrentJSON: [
        {
          county: "DEKALB",
          precinct: "P1",
          votesByDay: [{ DaysFromElection: -10, DateDT: "2024-10-26", votesToDate: 120, votesOnDate: 20 }],
        },
      ],
      absenteeBaseJSON: [
        {
          county: "DEKALB",
          precinct: "P1",
          votesByDay: [
            { DaysFromElection: -10, DateDT: "2020-10-24", votesToDate: 100, votesOnDate: 10 },
            { DaysFromElection: -5, DateDT: "2020-10-29", votesToDate: 200, votesOnDate: 100 },
          ],
        },
      ],
    });

    const row = result.get("DEKALB##P1");
    expect(row?.CTYNAME).toBe("DEKALB");
    expect(row?.PRECINCT_N).toBe("P1");
    expect(row?.absenteeBallotComparison?.previousVotesSameDay).toBe(200);
  });
});
