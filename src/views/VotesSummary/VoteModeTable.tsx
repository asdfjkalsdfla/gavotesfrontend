import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/views/VotesTable/DataTable";
import { DataTableColumnHeader } from "@/views/VotesTable/DataTableColumnHeader";
import { DataTableCellNumeric } from "@/views/VotesTable/DataTableCellNumeric";
import type { DataTableFeatures } from "@/views/VotesTable/data-table-features";
import type ElectionResult from "@/lib/electionResults/ElectionResult";
import type { ElectionRace } from "@/lib/electionResults/types";
import { numberFormat, numberFormatPercent } from "@/lib/format";

interface VoteModeTableProps {
  race: ElectionRace | undefined;
  resultsByMode: ElectionResult[] | undefined;
}

export default function VoteModeTable({ race, resultsByMode = [] }: VoteModeTableProps) {
  const columnsVoteMode = useMemo<ColumnDef<DataTableFeatures, ElectionResult>[]>(
    () => [
      {
        id: "mode",
        accessorKey: "mode",
        meta: { title: "Vote Mode" },
        header: ({ column }) => <DataTableColumnHeader column={column} title="Vote Mode" />,
        enableHiding: false,
      },
      {
        id: `${race?.name ?? ""}##perR`,
        accessorKey: "republican",
        meta: { title: `${race?.republican} (R)` },
        header: ({ column }) => <DataTableColumnHeader column={column} title={column.columnDef.meta?.title ?? ""} />,
        cell: ({ row }) => (
          <DataTableCellNumeric>
            {numberFormat.format(row.original?.republican ?? 0)} ({numberFormatPercent.format(row.original?.perRepublican ?? 0)})
          </DataTableCellNumeric>
        ),
      },
      {
        id: `${race?.name ?? ""}##perD`,
        accessorKey: "democratic",
        meta: { title: `${race?.democratic} (D)` },
        header: ({ column }) => <DataTableColumnHeader column={column} title={column.columnDef.meta?.title ?? ""} />,
        cell: ({ row }) => (
          <DataTableCellNumeric>
            {numberFormat.format(row.original?.democratic ?? 0)} ({numberFormatPercent.format(row.original?.perDemocratic ?? 0)})
          </DataTableCellNumeric>
        ),
      },
    ],
    [race],
  );

  return <DataTable columns={columnsVoteMode} data={resultsByMode} initialSortColumn="mode" />;
}
