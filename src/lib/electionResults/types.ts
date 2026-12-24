// Type definitions for the Election Models

export interface Election {
  name: string;
  label: string;
  date: string;
  isCurrentElection?: boolean;
  races: ElectionRace[];
}

export interface ElectionRace {
  name: string;
  republican: string;
  democratic: string;
  election?: Election;
}

export interface ElectionResultData {
  race?: string;
  democratic?: number;
  republican?: number;
  other?: number;
  mode?: string;
  resultsByMode?: ElectionResultData[];
  lastUpdated?: string;
  vap?: number;
}

export interface VotesByDay {
  DaysFromElection: number;
  DateDT: string;
  votesToDate: number;
  votesOnDate: number;
}

export interface AbsenteeBallotsData {
  votesByDay: VotesByDay[];
  lastUpdated?: string;
}

export interface DemographicsData {
  id?: string;
  county?: string;
  CTYNAME?: string;
  precinct?: string;
  pop?: number;
  vap?: number;
  white?: number;
  black?: number;
  hispanic?: number;
  asian?: number;
  other?: number;
  male?: number;
  female?: number;
  age18to29?: number;
  age30to44?: number;
  age45to64?: number;
  age65Plus?: number;
  eduPop25Plus?: number;
  college?: number;
  households?: number;
  medianIncome?: number;
  source?: string;
}

// Combined election data row interface - used for processed election data
// Note: Uses 'unknown' to avoid circular imports with model classes
export interface CombinedElectionRow {
  id: string;
  CTYNAME: string;
  PRECINCT_N?: string;
  absenteeCurrent?: unknown; // AbsenteeBallots instance
  absenteeBase?: unknown; // AbsenteeBallots instance
  electionResultsAllCurrent?: unknown[]; // ElectionResult[] instances
  electionResultsCurrent?: unknown; // ElectionResult instance
  electionResultsAllBase?: unknown[]; // ElectionResult[] instances
  electionResultsBase?: unknown; // ElectionResult instance
  electionResultsComparison?: unknown; // ElectionResultComparison instance
  absenteeBallotComparison?: unknown | null; // AbsenteeBallotsComparison instance
  demographics?: unknown; // Demographics instance
  absenteeLastUpdated?: string;
  electionResultsLastUpdated?: string;
  lastUpdated?: string;
}
