import AbsenteeBallots from "./AbsenteeBallots";
import AbsenteeBallotsComparison from "./AbsenteeBallotsComparison";
import type CombinedElectionRow from "./CombinedElectionRow";
import Demographics from "./Demographics";
import ElectionResult from "./ElectionResult";
import ElectionResultComparison from "./ElectionResultComparison";
import type { AbsenteeBallotsData, DemographicsData, ElectionRace, ElectionResultData, VotesByDay } from "./types";
import { getMostRecentDate } from "@/lib/format";

export interface RawDataRow {
  county: string;
  precinct?: string;
  races?: ElectionResultData[];
  votesByDay?: VotesByDay[];
  id?: string;
  lastUpdated?: string;
  [key: string]: unknown;
}

export interface CombineElectionDataParams {
  absenteeCurrentJSON?: RawDataRow[] | null;
  absenteeBaseJSON?: RawDataRow[] | null;
  electionResultsCurrentJSON?: RawDataRow[] | null;
  electionResultBaseJSON?: RawDataRow[] | null;
  demographicsJSON?: RawDataRow[] | null;
  isCountyLevel: boolean;
  resultsElectionRaceCurrent: ElectionRace | null;
  resultsElectionRacePrevious: ElectionRace | null;
  targetDaysOut?: number;
}

export function combineElectionData({
  absenteeCurrentJSON,
  absenteeBaseJSON,
  electionResultsCurrentJSON,
  electionResultBaseJSON,
  demographicsJSON,
  isCountyLevel,
  resultsElectionRaceCurrent,
  resultsElectionRacePrevious,
  targetDaysOut,
}: CombineElectionDataParams): Map<string, CombinedElectionRow> {
  const hasAnyData =
    (absenteeCurrentJSON && absenteeCurrentJSON.length > 0) ||
    (electionResultsCurrentJSON && electionResultsCurrentJSON.length > 0) ||
    (demographicsJSON && demographicsJSON.length > 0);

  if (!hasAnyData) {
    return new Map();
  }

  const combinedElectionData = new Map<string, CombinedElectionRow>();

  const filterResultAndAddToCombinedData = (
    dataJSON: RawDataRow[] | null | undefined,
    callback: (electionDataForRow: CombinedElectionRow, row: RawDataRow) => void,
  ): void => {
    if (!dataJSON || !Array.isArray(dataJSON)) {
      return;
    }
    dataJSON
      .filter((row) => row.county !== "FAKECOUNTY")
      .forEach((row) => {
        const id = isCountyLevel ? row.county : `${row.county}##${row.precinct}`;
        const electionDataForRow = combinedElectionData.get(id) || {
          id,
          CTYNAME: row.county,
          PRECINCT_N: row.precinct,
        };
        callback(electionDataForRow, row);
        combinedElectionData.set(id, electionDataForRow);
      });
  };

  // 1. Process Current Absentee
  if (absenteeCurrentJSON) {
    filterResultAndAddToCombinedData(absenteeCurrentJSON, (electionDataForRow, row) => {
      electionDataForRow.absenteeCurrent = new AbsenteeBallots(row as AbsenteeBallotsData);
      if (row.lastUpdated) {
        electionDataForRow.absenteeLastUpdated = row.lastUpdated;
      }
    });
  }

  // 2. Process Baseline Absentee
  if (absenteeBaseJSON) {
    filterResultAndAddToCombinedData(absenteeBaseJSON, (electionDataForRow, row) => {
      electionDataForRow.absenteeBase = new AbsenteeBallots(row as AbsenteeBallotsData);
    });
  }

  // 3. Process Current Election Results
  let rdStateVotesTotalCurrent = 0;
  if (resultsElectionRaceCurrent && electionResultsCurrentJSON) {
    filterResultAndAddToCombinedData(electionResultsCurrentJSON, (electionDataForRow, row) => {
      electionDataForRow.electionResultsAllCurrent =
        row.races?.map((race) => {
          const res = new ElectionResult(race);
          if (row.lastUpdated && !res.lastUpdated) {
            res.lastUpdated = row.lastUpdated;
          }
          return res;
        }) || [];
      electionDataForRow.electionResultsCurrent = electionDataForRow.electionResultsAllCurrent?.find(
        (election) => election.race === resultsElectionRaceCurrent.name,
      );
      rdStateVotesTotalCurrent += electionDataForRow?.electionResultsCurrent?.totalVotesRD || 0;
      if (row.lastUpdated) {
        electionDataForRow.electionResultsLastUpdated = row.lastUpdated;
      }
    });
  }

  // 4. Process Baseline Election Results
  let rdStateVotesTotalBase = 0;
  if (resultsElectionRacePrevious && electionResultBaseJSON) {
    filterResultAndAddToCombinedData(electionResultBaseJSON, (electionDataForRow, row) => {
      electionDataForRow.electionResultsAllBase = row.races?.map((race) => new ElectionResult(race)) || [];
      electionDataForRow.electionResultsBase = electionDataForRow.electionResultsAllBase?.find(
        (election) => election.race === resultsElectionRacePrevious.name,
      );
      rdStateVotesTotalBase += electionDataForRow?.electionResultsBase?.totalVotesRD || 0;
    });
  }

  // 5. Compute Comparisons when paired data exists
  const scaleFactor = rdStateVotesTotalBase !== 0 && rdStateVotesTotalCurrent !== 0 ? rdStateVotesTotalCurrent / rdStateVotesTotalBase : 1;

  // Determine target days out for absentee comparison (use provided statewide days out, or compute max from current absentee dataset)
  let effectiveDaysOut = targetDaysOut;
  if (effectiveDaysOut === undefined && absenteeCurrentJSON && Array.isArray(absenteeCurrentJSON)) {
    let maxDay = -9000;
    combinedElectionData.forEach((result) => {
      const day = result.absenteeCurrent?.latestDaysFromElection;
      if (day !== undefined && day > maxDay) {
        maxDay = day;
      }
    });
    if (maxDay !== -9000) {
      effectiveDaysOut = maxDay;
    }
  }

  combinedElectionData.forEach((result) => {
    if (result.electionResultsCurrent && result.electionResultsBase) {
      result.electionResultsComparison = new ElectionResultComparison(result.electionResultsCurrent, result.electionResultsBase, scaleFactor);
    } else {
      result.electionResultsComparison = undefined;
    }

    if (result.absenteeBase && (result.absenteeCurrent || (absenteeCurrentJSON && absenteeCurrentJSON.length > 0))) {
      const currentBallots = result.absenteeCurrent ?? new AbsenteeBallots({ votesByDay: [] });
      result.absenteeBallotComparison = new AbsenteeBallotsComparison(currentBallots, result.absenteeBase, effectiveDaysOut);
    } else {
      result.absenteeBallotComparison = null;
    }

    const absenteeDate = result.absenteeLastUpdated || result.absenteeCurrent?.lastUpdated;
    const resultsDate = result.electionResultsLastUpdated || result.electionResultsCurrent?.lastUpdated;
    result.lastUpdated = getMostRecentDate(absenteeDate, resultsDate);
  });

  // 6. Process Demographics
  const attachDemographics = (row: CombinedElectionRow, demographics: Demographics) => {
    row.demographics = demographics;
    if (demographics.vap && demographics.vap > 0) {
      for (const result of row.electionResultsAllCurrent ?? []) {
        result.vap = demographics.vap;
      }
      for (const result of row.electionResultsAllBase ?? []) {
        result.vap = demographics.vap;
      }
    }
  };

  if (demographicsJSON && Array.isArray(demographicsJSON)) {
    if (demographicsJSON.length === 1 && combinedElectionData.size === 1 && demographicsJSON[0]?.id === "GA") {
      const stateRow = combinedElectionData.values().next().value;
      if (stateRow) {
        attachDemographics(stateRow, new Demographics(demographicsJSON[0] as DemographicsData));
      }
    } else {
      demographicsJSON.forEach((row) => {
        const id = row.id;
        if (!id) {
          return;
        }
        const properties = combinedElectionData.get(id) || {
          id,
          CTYNAME: row.county,
          PRECINCT_N: row.precinct,
        };
        attachDemographics(properties, new Demographics(row as DemographicsData));
        combinedElectionData.set(id, properties);
      });
    }
  }

  return combinedElectionData;
}
