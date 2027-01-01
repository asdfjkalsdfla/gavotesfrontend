import { Link } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTableColumnHeader } from "./DataTableColumnHeader.tsx";
import { DataTableCellNumeric } from "./DataTableCellNumeric.tsx";
import { numberFormat, numberFormatCurrency, numberFormatPercent, numberFormatRatio } from "@/lib/format";
import { buildViewPath } from "@/lib/routes";
import { formatCountyName } from "@/lib/seo";
import { RDIndicator } from "@/components/RDIndicator";
import {
  ABSENTEE_COMPARISON_TABLE_METRICS,
  DEMOGRAPHIC_TABLE_METRICS,
  ELECTION_COMPARISON_TABLE_METRICS,
  METRICS,
  getMetricLabel,
  type MetricFormat,
  type MetricId,
} from "@/config/metrics";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import type { Election, ElectionRace } from "@/lib/electionResults/types";
import type { DataTableFeatures } from "./data-table-features.ts";

function renderFormattedCell(rawValue: number | undefined, format: MetricFormat, partyPolarity: "D" | "R" = "D") {
  const value = rawValue ?? 0;
  const indicatorValue = partyPolarity === "R" ? -1 * value : value;

  switch (format) {
    case "percent":
      return <DataTableCellNumeric>{numberFormatPercent.format(value)}</DataTableCellNumeric>;
    case "ratio":
      return <DataTableCellNumeric>{numberFormatRatio.format(value)}</DataTableCellNumeric>;
    case "partyMargin":
      return (
        <DataTableCellNumeric>
          <RDIndicator value={indicatorValue} /> {numberFormat.format(Math.abs(value))}
        </DataTableCellNumeric>
      );
    case "partyPercent":
      return (
        <DataTableCellNumeric>
          <RDIndicator value={indicatorValue} /> {numberFormatPercent.format(Math.abs(value))}
        </DataTableCellNumeric>
      );
    case "currency":
      return <DataTableCellNumeric>{rawValue !== undefined ? numberFormatCurrency.format(rawValue) : "—"}</DataTableCellNumeric>;
    case "integer":
    default:
      return <DataTableCellNumeric>{numberFormat.format(value)}</DataTableCellNumeric>;
  }
}

function buildMetricColumn(metricId: MetricId, options?: { idPrefix?: string }): ColumnDef<DataTableFeatures, CombinedElectionRow> {
  const metric = METRICS[metricId];
  const title = getMetricLabel(metricId, "table");
  const partyPolarity = "partyPolarity" in metric ? metric.partyPolarity : "D";
  const getValue = "getValue" in metric ? metric.getValue : undefined;

  return {
    id: options?.idPrefix ? `${options.idPrefix}##${metricId}` : metricId,
    meta: { title },
    header: ({ column }) => <DataTableColumnHeader column={column} title={column.columnDef.meta?.title ?? ""} />,
    accessorFn: (originalRow) => getValue?.(originalRow),
    cell: ({ getValue: cellGetValue }) => renderFormattedCell(cellGetValue<number | undefined>(), metric.format, partyPolarity),
  };
}

function buildNumericColumn(
  id: string,
  title: string,
  accessorFn: (row: CombinedElectionRow) => number | undefined,
  format: MetricFormat,
  partyPolarity: "D" | "R" = "D",
): ColumnDef<DataTableFeatures, CombinedElectionRow> {
  return {
    id,
    meta: { title },
    header: ({ column }) => <DataTableColumnHeader column={column} title={column.columnDef.meta?.title ?? ""} />,
    accessorFn,
    cell: ({ getValue }) => renderFormattedCell(getValue<number | undefined>(), format, partyPolarity),
  };
}

export function dataColumnBuilder(
  currentAbsenteeElection: Election | undefined,
  baseAbsenteeElection: Election | undefined,
  currentElectionRace: ElectionRace | undefined,
  previousElectionRace: ElectionRace | undefined,
): ColumnDef<DataTableFeatures, CombinedElectionRow>[] {
  return [
    absenteeComparisonColumnsBuilder(),
    absenteeColumnsBuilder(currentAbsenteeElection, "absenteeCurrent"),
    absenteeColumnsBuilder(baseAbsenteeElection, "absenteeBase"),
    electionResultColumnsBuilder(currentElectionRace, "electionResultsCurrent"),
    electionResultColumnsBuilder(previousElectionRace, "electionResultsBase"),
    electionResultComparisonColumnsBuilder(),
    demographicColumnBuilder(),
  ];
}

export function idColumnBuilder(
  isCountyLevel: boolean,
  updateIsCountyLevel: (value: boolean) => void,
  updateActiveSelection: (value: string | null) => void,
): ColumnDef<DataTableFeatures, CombinedElectionRow>[] {
  const idColumnsParent: ColumnDef<DataTableFeatures, CombinedElectionRow>[] = [
    {
      id: "county",
      accessorKey: "CTYNAME",
      meta: { title: "County" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="County" />,
      cell: ({ getValue }) => {
        const countyName = getValue<string>();
        const displayName = countyName ? formatCountyName(countyName) : "";
        return isCountyLevel ? (
          <Link
            to={buildViewPath("table", countyName)}
            search={true}
            className="text-left underline hover:no-underline"
            onClick={() => {
              updateIsCountyLevel(false);
              updateActiveSelection(countyName);
            }}
          >
            {displayName}
          </Link>
        ) : (
          <span>{displayName}</span>
        );
      },
      enableHiding: false,
    },
  ];
  if (!isCountyLevel) {
    idColumnsParent.push({
      id: "precinct",
      accessorKey: "PRECINCT_N",
      meta: { title: "Precinct" },
      header: ({ column }) => <DataTableColumnHeader column={column} title="Precinct" />,
    });
  }
  return idColumnsParent;
}

const absenteeComparisonColumnsBuilder = (): ColumnDef<DataTableFeatures, CombinedElectionRow> => ({
  header: "Comparison of Absentee Ballots",
  meta: { title: "Comparison of Absentee Ballots" },
  id: "absCompare",
  columns: ABSENTEE_COMPARISON_TABLE_METRICS.map((id) => buildMetricColumn(id)),
});

const absenteeColumnsBuilder = (
  electionInfo: Election | undefined,
  absenteeElectionColumn: "absenteeCurrent" | "absenteeBase",
): ColumnDef<DataTableFeatures, CombinedElectionRow> => ({
  id: `absBallots##${electionInfo?.name}`,
  meta: { title: `Absentee Ballots - ${electionInfo?.label}` },
  header: `Absentee Ballots - ${electionInfo?.label}`,
  columns: [
    buildNumericColumn(
      `${absenteeElectionColumn}##absenteeVotesAsOfCurrentDate`,
      "At Same Days to Election",
      (row) =>
        absenteeElectionColumn === "absenteeBase"
          ? (row.absenteeBallotComparison?.previousVotesSameDay ?? row.absenteeBase?.absenteeVotesAsOfCurrentDate)
          : row.absenteeCurrent?.totalAbsenteeVotes,
      "integer",
    ),
    buildNumericColumn(`${absenteeElectionColumn}##totalAbsenteeVotes`, "Totals", (row) => row[absenteeElectionColumn]?.totalAbsenteeVotes, "integer"),
  ],
});

const electionResultColumnsBuilder = (
  raceInfo: ElectionRace | undefined,
  raceColumn: "electionResultsCurrent" | "electionResultsBase",
): ColumnDef<DataTableFeatures, CombinedElectionRow> => ({
  id: `electionResult##${raceInfo?.election?.label}##${raceInfo?.name}`,
  meta: { title: `${raceInfo?.election?.label} - ${raceInfo?.name}` },
  header: ({ column }) => <DataTableColumnHeader column={column} title={column.columnDef.meta?.title ?? ""} />,
  columns: [
    buildNumericColumn(`${raceColumn}##republican`, `${raceInfo?.republican} (R)`, (row) => row[raceColumn]?.republican, "integer"),
    buildNumericColumn(`${raceColumn}##perRepublican`, `${raceInfo?.republican} (R) %`, (row) => row[raceColumn]?.perRepublican, "percent"),
    buildNumericColumn(`${raceColumn}##democratic`, `${raceInfo?.democratic} (D)`, (row) => row[raceColumn]?.democratic, "integer"),
    buildNumericColumn(`${raceColumn}##perDemocratic`, `${raceInfo?.democratic} (D) %`, (row) => row[raceColumn]?.perDemocratic, "percent"),
    buildNumericColumn(`${raceColumn}##other`, "Other Candidates", (row) => row[raceColumn]?.other, "integer"),
    buildNumericColumn(`${raceColumn}##perOther`, "Other %", (row) => row[raceColumn]?.perOther, "percent"),
    buildNumericColumn(`${raceColumn}##totalVotes`, "Total", (row) => row[raceColumn]?.totalVotes, "integer"),
    buildNumericColumn(`${raceColumn}##estVapTurnout`, "Est. VAP Turnout", (row) => row[raceColumn]?.estVapTurnout, "percent"),
    buildNumericColumn(`${raceColumn}##marginDemocratic`, "Margin", (row) => row[raceColumn]?.marginDemocratic, "partyMargin"),
    buildNumericColumn(`${raceColumn}##marginPerPerDemocratic`, "Margin %", (row) => row[raceColumn]?.marginPerPerDemocratic, "partyPercent"),
    buildNumericColumn(
      `${raceColumn}##marginEarlyPerRepublican`,
      "Early Vote Margin %",
      (row) => row[raceColumn]?.marginEarlyPerRepublican,
      "partyPercent",
      "R",
    ),
  ],
});

const electionResultComparisonColumnsBuilder = (): ColumnDef<DataTableFeatures, CombinedElectionRow> => ({
  id: "electionResultCompare",
  meta: { title: "Comparison of Election Results" },
  header: ({ column }) => <DataTableColumnHeader column={column} title={column.columnDef.meta?.title ?? ""} />,
  columns: ELECTION_COMPARISON_TABLE_METRICS.map((id) => buildMetricColumn(id)),
});

const demographicColumnBuilder = (): ColumnDef<DataTableFeatures, CombinedElectionRow> => ({
  id: "demographics",
  meta: { title: "Demographics" },
  header: ({ column }) => <DataTableColumnHeader column={column} title={column.columnDef.meta?.title ?? ""} />,
  columns: DEMOGRAPHIC_TABLE_METRICS.map((id) => buildMetricColumn(id, { idPrefix: "demographics" })),
});
