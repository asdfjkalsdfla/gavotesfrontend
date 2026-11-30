import React, { useMemo } from "react";
import { DataTable } from "../VotesTable/DataTable.tsx";
import { DataTableColumnHeader } from "../VotesTable/DataTableColumnHeader.tsx";
import { DataTableCellNumeric } from "../VotesTable/DataTableCellNumeric.tsx";
import { numberFormat, numberFormatPercent } from "../../Utils.jsx";

export default function VoteModeTable({ race, resultsByMode }) {
  const columnsVoteMode = useMemo(
    () => [
      {
        id: "mode",
        accessorKey: "mode",
        meta: { title: "Vote Mode" },
        header: ({ column }) => <DataTableColumnHeader column={column} title="Vote Mode" />,
        enableHiding: false,
      },
      {
        id: `${race}##perR`,
        accessorKey: "republican",
        meta: { title: `${race?.republican} (R)` },
        header: ({ column }) => <DataTableColumnHeader column={column} title={column.columnDef.meta.title} />,
        cell: ({ row }) => (
          <DataTableCellNumeric>
            {numberFormat.format(row.original?.republican)} ({numberFormatPercent.format(row.original?.perRepublican)})
          </DataTableCellNumeric>
        ),
      },
      {
        id: `${race}##perD`,
        accessorKey: "democratic",
        meta: { title: `${race?.democratic} (D)` },
        header: ({ column }) => <DataTableColumnHeader column={column} title={column.columnDef.meta.title} />,
        cell: ({ row }) => (
          <DataTableCellNumeric>
            {numberFormat.format(row.original?.democratic)} ({numberFormatPercent.format(row.original?.perDemocratic)})
          </DataTableCellNumeric>
        ),
      },
    ],
    [race],
  );

  return <DataTable columns={columnsVoteMode} data={resultsByMode} initialSortColumn="mode" />;
}
