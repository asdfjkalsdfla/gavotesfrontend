import { numberFormat, numberFormatCurrency, numberFormatPercent, numberFormatRatio } from "@/lib/format";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";

export type MetricDomain = "electionResults" | "absentee" | "demographics" | "none";

export type MetricFormat = "percent" | "integer" | "currency" | "ratio" | "partyShare" | "partyMargin" | "partyPercent" | "none";

export interface MetricDefinition {
  /** Default display label shared across dropdowns, legends, and tables. */
  label: string;
  /** Optional override for map option dropdowns when wording differs from scatter/default. */
  mapLabel?: string;
  /** Optional override for scatter axis dropdowns/labels. */
  scatterLabel?: string;
  /** Optional override for the MapScale legend heading. */
  legendLabel?: string;
  /** Optional override for compact table column headers. */
  tableLabel?: string;
  /** Which dataset must be fetched for this metric. */
  domain: MetricDomain;
  /** Whether computing this metric also requires demographics data (even if domain is electionResults). */
  requiresDemographics?: boolean;
  /** How numeric values of this metric are formatted in cells, tooltips, and legends. */
  format: MetricFormat;
  /** Sign convention for party-signed metrics: "D" means >0 is Democratic (default), "R" means >0 is Republican. */
  partyPolarity?: "D" | "R";
  /** Whether the map renders proportional circles (ScatterplotLayer) instead of a choropleth fill. */
  mapVisualization?: "choropleth" | "bubble";
  /** Canonical raw value accessor from a CombinedElectionRow. */
  getValue?: (row: CombinedElectionRow) => number | undefined;
}

export const METRICS = {
  voteShare: {
    label: "Vote Share (Rep / Dem)",
    domain: "electionResults",
    format: "partyShare",
    getValue: (row) => row.electionResultsCurrent?.perDemocratic,
  },
  previousVoteShare: {
    label: "Previous Election Vote Share",
    domain: "electionResults",
    format: "partyShare",
    getValue: (row) => row.electionResultsBase?.perDemocratic,
  },
  voteMargin: {
    label: "Vote Margin",
    domain: "electionResults",
    format: "partyMargin",
    mapVisualization: "bubble",
    getValue: (row) => row.electionResultsCurrent?.marginDemocratic,
  },
  voteSwing: {
    label: "Vote Swing (Shift in R/D %)",
    domain: "electionResults",
    format: "partyPercent",
    partyPolarity: "D",
    getValue: (row) => row.electionResultsComparison?.perShiftDemocratic,
  },
  earlyVoteSwing: {
    label: "EV Shift in R/D %",
    domain: "electionResults",
    format: "partyPercent",
    partyPolarity: "R",
    getValue: (row) => row.electionResultsComparison?.perShiftRepublicanEarly,
  },
  voteShift: {
    label: "Shift in Vote Margin",
    domain: "electionResults",
    format: "partyMargin",
    mapVisualization: "bubble",
    getValue: (row) => row.electionResultsComparison?.voteShiftDemocratic,
  },
  voteShiftNormalized: {
    label: "Shift in Vote Margin (normalized)",
    domain: "electionResults",
    format: "partyMargin",
    mapVisualization: "bubble",
    getValue: (row) => row.electionResultsComparison?.voteShiftDemocraticNormalized,
  },
  turnoutPercent: {
    label: "% of Previous Turnout",
    domain: "electionResults",
    format: "percent",
    getValue: (row) => row.electionResultsComparison?.totalVotesPercent,
  },
  vapTurnout: {
    label: "Est. VAP Turnout %",
    legendLabel: "Estimated Voting-Age (18+) Turnout %",
    tableLabel: "Est. VAP Turnout",
    domain: "electionResults",
    requiresDemographics: true,
    format: "percent",
    getValue: (row) => row.electionResultsCurrent?.estVapTurnout,
  },
  turnoutRepublicanPercent: {
    label: "Change in R Turnout",
    domain: "electionResults",
    format: "percent",
    getValue: (row) => row.electionResultsComparison?.totalVotesRepublicanPercent,
  },
  turnoutDemocraticPercent: {
    label: "Change in D Turnout",
    domain: "electionResults",
    format: "percent",
    getValue: (row) => row.electionResultsComparison?.totalVotesDemocraticPercent,
  },
  absenteeTurnoutSameDay: {
    label: "Absentee Votes @ Same Day",
    tableLabel: "Ratio on Same Day",
    domain: "absentee",
    format: "ratio",
    getValue: (row) => row.absenteeBallotComparison?.turnoutAbsenteeBallotsSameDay,
  },
  absenteeTurnoutTotal: {
    label: "% of Absentee Votes",
    tableLabel: "Ratio on All",
    domain: "absentee",
    format: "ratio",
    getValue: (row) => row.absenteeBallotComparison?.turnoutAbsenteeBallots,
  },
  absenteeVotes: {
    label: "Total Absentee Votes",
    domain: "absentee",
    format: "integer",
    getValue: (row) => row.absenteeCurrent?.totalAbsenteeVotes,
  },
  whitePer: {
    label: "White %",
    legendLabel: "White Population %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.whitePer,
  },
  blackPer: {
    label: "Black %",
    legendLabel: "Black Population %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.blackPer,
  },
  hispanicPer: {
    label: "Hispanic %",
    legendLabel: "Hispanic Population %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.hispanicPer,
  },
  asianPer: {
    label: "Asian %",
    legendLabel: "Asian Population %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.asianPer,
  },
  otherPer: {
    label: "Other / Multiracial %",
    tableLabel: "Other %",
    legendLabel: "Other / Multiracial %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.otherPer,
  },
  femalePer: {
    label: "Female %",
    legendLabel: "Female Population %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.femalePer,
  },
  vapPer: {
    label: "Voting-Age (18+) %",
    tableLabel: "18+ %",
    legendLabel: "Voting-Age (18+) Population %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.vapPer,
  },
  age18to29Per: {
    label: "Age 18–29 % (of 18+)",
    tableLabel: "18–29 %",
    legendLabel: "Adults Aged 18–29 %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.age18to29Per,
  },
  age30to44Per: {
    label: "Age 30–44 % (of 18+)",
    tableLabel: "30–44 %",
    legendLabel: "Adults Aged 30–44 %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.age30to44Per,
  },
  age45to64Per: {
    label: "Age 45–64 % (of 18+)",
    tableLabel: "45–64 %",
    legendLabel: "Adults Aged 45–64 %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.age45to64Per,
  },
  age65PlusPer: {
    label: "Age 65+ % (of 18+)",
    tableLabel: "65+ %",
    legendLabel: "Adults Aged 65+ %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.age65PlusPer,
  },
  collegePer: {
    label: "College Degree (25+) %",
    tableLabel: "College %",
    legendLabel: "Bachelor's Degree+ (25+) %",
    domain: "demographics",
    format: "percent",
    getValue: (row) => row.demographics?.collegePer,
  },
  medianIncome: {
    label: "Median Household Income",
    tableLabel: "Med. Income",
    legendLabel: "Median Household Income",
    domain: "demographics",
    format: "currency",
    getValue: (row) => row.demographics?.medianIncome,
  },
  none: {
    label: "None",
    domain: "none",
    format: "none",
  },
} as const satisfies Record<string, MetricDefinition>;

export type MetricId = keyof typeof METRICS;

// Per-view metric allowlists
export const SCATTER_X_METRICS = [
  "voteShare",
  "previousVoteShare",
  "voteSwing",
  "whitePer",
  "blackPer",
  "hispanicPer",
  "asianPer",
  "otherPer",
  "femalePer",
  "vapPer",
  "age18to29Per",
  "age30to44Per",
  "age45to64Per",
  "age65PlusPer",
  "collegePer",
  "medianIncome",
] as const satisfies readonly MetricId[];

export const SCATTER_Y_METRICS = [
  "voteShare",
  "previousVoteShare",
  "voteSwing",
  "turnoutPercent",
  "vapTurnout",
  "turnoutRepublicanPercent",
  "turnoutDemocraticPercent",
  "absenteeTurnoutSameDay",
  "absenteeTurnoutTotal",
] as const satisfies readonly MetricId[];

export const MAP_COLOR_METRICS = [
  "voteShare",
  "voteMargin",
  "voteSwing",
  "turnoutPercent",
  "vapTurnout",
  "voteShiftNormalized",
  "whitePer",
  "blackPer",
  "hispanicPer",
  "asianPer",
  "otherPer",
  "femalePer",
  "vapPer",
  "age18to29Per",
  "age30to44Per",
  "age45to64Per",
  "age65PlusPer",
  "collegePer",
  "medianIncome",
  "absenteeTurnoutSameDay",
  "absenteeTurnoutTotal",
  "absenteeVotes",
] as const satisfies readonly MetricId[];

export const MAP_ELEVATION_METRICS = ["absenteeTurnoutSameDay", "absenteeTurnoutTotal", "absenteeVotes", "none"] as const satisfies readonly MetricId[];

export const ABSENTEE_COMPARISON_TABLE_METRICS = ["absenteeTurnoutSameDay", "absenteeTurnoutTotal"] as const satisfies readonly MetricId[];

export const ELECTION_COMPARISON_TABLE_METRICS = [
  "voteSwing",
  "turnoutPercent",
  "voteShiftNormalized",
  "earlyVoteSwing",
] as const satisfies readonly MetricId[];

export const DEMOGRAPHIC_TABLE_METRICS = [
  "whitePer",
  "blackPer",
  "hispanicPer",
  "asianPer",
  "otherPer",
  "femalePer",
  "vapPer",
  "age18to29Per",
  "age30to44Per",
  "age45to64Per",
  "age65PlusPer",
  "collegePer",
  "medianIncome",
] as const satisfies readonly MetricId[];

export type ScatterXMetric = (typeof SCATTER_X_METRICS)[number];
export type ScatterYMetric = (typeof SCATTER_Y_METRICS)[number];
export type ColorApproach = (typeof MAP_COLOR_METRICS)[number];
export type ElevationApproach = (typeof MAP_ELEVATION_METRICS)[number];

// Automatically derived domain sets (used by ElectionDataProvider & route prefetching)
const metricEntries = Object.entries(METRICS) as Array<[MetricId, MetricDefinition]>;

export const DEMOGRAPHIC_METRICS: ReadonlySet<string> = new Set(metricEntries.filter(([, def]) => def.domain === "demographics").map(([id]) => id));

export const DEMOGRAPHICS_DEPENDENT_METRICS: ReadonlySet<string> = new Set(
  metricEntries.filter(([, def]) => def.domain === "demographics" || ("requiresDemographics" in def && def.requiresDemographics)).map(([id]) => id),
);

export const ABSENTEE_METRICS: ReadonlySet<string> = new Set(metricEntries.filter(([, def]) => def.domain === "absentee").map(([id]) => id));

export const MAP_BUBBLE_METRICS: ReadonlySet<string> = new Set(metricEntries.filter(([, def]) => def.mapVisualization === "bubble").map(([id]) => id));

// Label & option builders
type LabelContext = "default" | "map" | "scatter" | "legend" | "table";

export function getMetric(metricId: string | null | undefined): MetricDefinition | undefined {
  if (!metricId) return undefined;
  return (METRICS as Record<string, MetricDefinition>)[metricId];
}

export function getMetricLabel(metricId: string, context: LabelContext = "default"): string {
  const def = getMetric(metricId);
  if (!def) return metricId;
  if (context === "map") return def.mapLabel ?? def.label;
  if (context === "scatter") return def.scatterLabel ?? def.label;
  if (context === "legend") return def.legendLabel ?? def.label;
  if (context === "table") return def.tableLabel ?? def.label;
  return def.label;
}

export function getMetricSelectItems<T extends MetricId>(metricIds: readonly T[], context: LabelContext = "default"): Record<T, string> {
  return Object.fromEntries(metricIds.map((id) => [id, getMetricLabel(id, context)])) as Record<T, string>;
}

export function getMetricValue(row: CombinedElectionRow | null | undefined, metricId: string): number | undefined {
  if (!row) return undefined;
  const def = getMetric(metricId);
  return def?.getValue?.(row);
}

export function formatMetricValue(value: number | null | undefined, metricId: string): string {
  if (value === undefined || value === null || Number.isNaN(value)) return "";
  const metric = getMetric(metricId);
  const partyPolarity = metric?.partyPolarity ?? "D";
  const demSigned = partyPolarity === "R" ? -1 * value : value;

  switch (metric?.format) {
    case "partyMargin": {
      const party = demSigned > 0 ? "D+" : demSigned < 0 ? "R+" : "";
      return `${party}${numberFormat.format(Math.abs(value))}`;
    }
    case "partyPercent": {
      const party = demSigned > 0 ? "D+" : demSigned < 0 ? "R+" : "";
      return `${party}${numberFormatPercent.format(Math.abs(value))}`;
    }
    case "partyShare":
      if (value > 0.5) return `D ${numberFormatPercent.format(value)}`;
      if (value < 0.5) return `R ${numberFormatPercent.format(1 - value)}`;
      return `Tie (${numberFormatPercent.format(value)})`;
    case "ratio":
      return `${numberFormatRatio.format(value)}×`;
    case "currency":
      return numberFormatCurrency.format(value);
    case "integer":
      return numberFormat.format(value);
    case "percent":
    default:
      return numberFormatPercent.format(value);
  }
}
