import { useDeferredValue, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { idColumnBuilder, dataColumnBuilder } from "./columns.tsx";
import { DataTable } from "./DataTable.tsx";
import { useElectionData } from "../../context/ElectionDataProvider.tsx";
import type CombinedElectionRow from "../../lib/electionResults/CombinedElectionRow.ts";
import { formatCountyName } from "@/lib/seo";

interface VotesTableProps {
  isCountyLevel: boolean;
  countyFilter?: string | null;
  updateIsCountyLevel: (value: boolean) => void;
  updateActiveSelection: (value: string | null) => void;
}

export default function VotesTable({ isCountyLevel, countyFilter, updateIsCountyLevel, updateActiveSelection }: VotesTableProps) {
  const { locationResults, currentElectionRace, previousElectionRace, currentAbsenteeElection, baseAbsenteeElection, isLoading, isError, error } =
    useElectionData();

  const idColumns = useMemo(
    () => idColumnBuilder(isCountyLevel, updateIsCountyLevel, updateActiveSelection),
    [isCountyLevel, updateIsCountyLevel, updateActiveSelection],
  );

  const dataColumns = useMemo(
    () => dataColumnBuilder(currentAbsenteeElection, baseAbsenteeElection, currentElectionRace, previousElectionRace),
    [currentAbsenteeElection, baseAbsenteeElection, currentElectionRace, previousElectionRace],
  );

  const columns = useMemo(() => {
    return [...idColumns, ...dataColumns];
  }, [idColumns, dataColumns]);

  const computedRows = useMemo<CombinedElectionRow[]>(() => [...locationResults.values()].filter((row) => row.CTYNAME), [locationResults]);
  const rows = useDeferredValue(computedRows);

  if (isLoading && rows.length === 0) return <div className="p-4">Loading...</div>;
  if (isError) return <div className="p-4">Error loading data: {error?.message}</div>;

  const formattedCounty = countyFilter ? formatCountyName(countyFilter) : null;

  return (
    <div className="p-4" style={{ width: "10fr", height: "1fr" }} data-testid="electionResultTableWrapper">
      <nav aria-label="Breadcrumb" className="mb-1 text-xs text-slate-500">
        <Link
          to="/"
          search={true}
          className="hover:text-slate-900 hover:underline"
          onClick={() => {
            updateActiveSelection(null);
            updateIsCountyLevel(true);
          }}
        >
          Georgia
        </Link>
        <span className="mx-1.5" aria-hidden="true">
          /
        </span>
        <Link to="/counties" search={true} className="hover:text-slate-900 hover:underline">
          Counties
        </Link>
        {formattedCounty && (
          <>
            <span className="mx-1.5" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-slate-700">{formattedCounty} County</span>
          </>
        )}
      </nav>
      <div className="mx-auto flex items-center justify-between">
        <div className="flex lg:flex-1">
          <h1 className="text-2xl font-bold">
            <Link
              to="/table"
              search={true}
              className="text-left underline hover:no-underline"
              onClick={() => {
                updateActiveSelection(null);
                updateIsCountyLevel(true);
              }}
            >
              State of Georgia
            </Link>
            {formattedCounty && <> — {formattedCounty} County Precincts</>}
          </h1>
        </div>
      </div>
      <div className="pt-6">
        <DataTable columns={columns} data={rows} initialSortColumn="county" />
      </div>
    </div>
  );
}
