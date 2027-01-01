import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import electionsData from "@/data/elections.json";
import { buildApiUrl, dataFileQueryOptions, type ElectionDataLevel } from "@/hooks/useElectionData";
import type { RawDataRow } from "@/lib/electionResults/combineElectionData";
import ElectionResult from "@/lib/electionResults/ElectionResult";
import type { Election, ElectionRace } from "@/lib/electionResults/types";

export interface HistoricalElectionSpec {
  election: Election;
  race: ElectionRace;
  shortLabel: string;
}

export interface HistoricalElectionPoint {
  index: number;
  electionName: string;
  electionLabel: string;
  shortLabel: string;
  date: string;
  raceName: string;
  republicanCandidate: string;
  democraticCandidate: string;
  marginDemocratic: number;
  perDemocratic: number;
  perRepublican: number;
  totalVotes: number;
}

function buildShortLabel(election: Election): string {
  const year = election.date.slice(2, 4);
  if (election.name.includes("runoff")) {
    return `'${year}R`;
  }
  return `'${year}`;
}

export function selectHeadlineRace(election: Election): ElectionRace | undefined {
  if (!election.races || election.races.length === 0) return undefined;
  const president = election.races.find((r) => r.name.toLowerCase().includes("president"));
  if (president) return president;
  const senateExact = election.races.find((r) => r.name === "US Senate");
  if (senateExact) return senateExact;
  const senatePerdue = election.races.find((r) => r.name.includes("Perdue"));
  if (senatePerdue) return senatePerdue;
  const senateAny = election.races.find((r) => r.name.toLowerCase().includes("senate"));
  if (senateAny) return senateAny;
  return election.races[0];
}

export const HISTORICAL_ELECTION_SPECS: readonly HistoricalElectionSpec[] = (electionsData as Election[])
  .filter((e) => !e.isCurrentElection && e.races && e.races.length > 0)
  .slice()
  .sort((a, b) => a.date.localeCompare(b.date))
  .flatMap((election) => {
    const race = selectHeadlineRace(election);
    if (!race) return [];
    return [{ election, race, shortLabel: buildShortLabel(election) }];
  });

function indexRawRows(rows: RawDataRow[] | null | undefined, level: ElectionDataLevel): Map<string, RawDataRow> {
  const map = new Map<string, RawDataRow>();
  if (!rows || !Array.isArray(rows)) return map;
  if (level === "state") {
    const first = rows.find((r) => r.county !== "FAKECOUNTY") ?? rows[0];
    if (first) map.set("STATE", first);
    return map;
  }
  for (const row of rows) {
    if (row.county === "FAKECOUNTY") continue;
    const key = level === "county" ? row.county : `${row.county}##${row.precinct}`;
    if (key) map.set(key, row);
  }
  return map;
}

interface UseHistoricalElectionDataOptions {
  level: ElectionDataLevel;
  locationId: string | null;
  enabled?: boolean;
}

export function useHistoricalElectionData({ level, locationId, enabled = true }: UseHistoricalElectionDataOptions) {
  const precinctCounty = level === "precinct" && locationId?.includes("##") ? locationId.split("##")[0] : null;
  const { indexedByElection, isAnyLoading } = useQueries({
    queries: HISTORICAL_ELECTION_SPECS.map((spec) => {
      const url = buildApiUrl("electionResults", "electionResultsSummary", spec.election.name, level, precinctCounty);
      return {
        ...dataFileQueryOptions<RawDataRow[]>(url, `Historical ${spec.election.label} (${level})`, enabled),
        select: (rows: RawDataRow[] | null) => indexRawRows(rows, level),
      };
    }),
    combine: (results) => ({
      indexedByElection: results.map((r) => r.data),
      isAnyLoading: results.some((r) => r.isLoading),
    }),
  });

  const lookupKey = level === "state" ? "STATE" : locationId;

  const points = useMemo<HistoricalElectionPoint[]>(() => {
    if (!enabled || !lookupKey) return [];

    const result: HistoricalElectionPoint[] = [];
    HISTORICAL_ELECTION_SPECS.forEach((spec, idx) => {
      const row = indexedByElection[idx]?.get(lookupKey);
      if (!row?.races) return;
      const raceData = row.races.find((r) => r.race === spec.race.name);
      if (!raceData) return;

      const parsed = new ElectionResult(raceData);
      if (parsed.totalVotes <= 0 || parsed.marginPerPerDemocratic === undefined || parsed.perDemocratic === undefined || parsed.perRepublican === undefined) {
        return;
      }

      result.push({
        index: result.length,
        electionName: spec.election.name,
        electionLabel: spec.election.label,
        shortLabel: spec.shortLabel,
        date: spec.election.date,
        raceName: spec.race.name,
        republicanCandidate: spec.race.republican,
        democraticCandidate: spec.race.democratic,
        marginDemocratic: parsed.marginPerPerDemocratic,
        perDemocratic: parsed.perDemocratic,
        perRepublican: parsed.perRepublican,
        totalVotes: parsed.totalVotes,
      });
    });

    return result;
  }, [enabled, lookupKey, indexedByElection]);

  const isLoading = enabled && isAnyLoading && points.length < 2;

  return {
    points,
    isLoading,
  };
}
