import { useState, useEffect, useMemo } from "react";
import Papa from "papaparse";
import { ChevronsUpDown, ArrowUpDown, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandList, CommandGroup, CommandInput, CommandItem } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { tableFeatures, useTable, rowSortingFeature, createSortedRowModel, type ColumnDef, type SortingState } from "@tanstack/react-table";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
});

type MatchTableFeatures = typeof features;

interface PrecinctMappingRow {
  county: string;
  precinct: string;
  mapPrecinctName: string;
  electionResultsPrecinctName: string;
  score: number;
}

interface ShapePrecinctProperties {
  CTYNAME: string;
  PRECINCT_I: string;
  PRECINCT_N: string;
}

interface ShapePrecinctFeature {
  properties: ShapePrecinctProperties;
}

interface ComboboxOption {
  value: string;
  label: string;
}

export default function PrecinctsResultToShapeMatch() {
  const [counties, updateCounties] = useState<string[]>([]);
  const [countiesNoMatch, updateCountiesNoMatch] = useState<string[]>([]);
  const [shapePrecincts, updateShapesPrecincts] = useState<Map<string, ShapePrecinctFeature>>(new Map());
  const [electionResultsPrecinctsToShapeMap, updateElectionResultsPrecinctsToShapeMap] = useState<Map<string, PrecinctMappingRow>>(new Map());
  const [electionResultNoMatch, updateElectionsNoMatch] = useState<PrecinctMappingRow[]>();
  const [manualElectionResultsPrecinctsToShapeMap, updateManualElectionResultsPrecinctsToShapeMap] = useState<Map<string, PrecinctMappingRow>>();

  useEffect(() => {
    const loadData = async () => {
      const fetchPromises = [
        fetch("/static/shapeFiles/GA_precincts_simple_2024.json"),
        fetch("/static/2024_general_map_2024_ids.csv"),
        fetch("/static/2024_general_map_2024_ids_manual.csv"),
      ];
      const [responseShape, responsePrecinctsMap, responsePrecinctMapManual] = await Promise.all(fetchPromises);
      if (!responseShape.ok || !responsePrecinctsMap.ok || !responsePrecinctMapManual.ok) {
        console.log("ERROR loading data file");
        return;
      }
      const [geoJSON, precinctResultsMapCSV, manualPrecinctResultsMapCSV] = (await Promise.all([
        responseShape.json(),
        responsePrecinctsMap.text(),
        responsePrecinctMapManual.text(),
      ])) as [{ features: ShapePrecinctFeature[] }, string, string];

      const electionPrecinctMap = new Map<string, PrecinctMappingRow>();
      const precinctResultsMap = Papa.parse<PrecinctMappingRow>(precinctResultsMapCSV, { header: true });
      precinctResultsMap.data.forEach((precinct) => {
        electionPrecinctMap.set(`${precinct.county}_${precinct.electionResultsPrecinctName}`.toUpperCase(), precinct);
      });
      updateElectionResultsPrecinctsToShapeMap(electionPrecinctMap);

      const shapePrecinctMap = new Map<string, ShapePrecinctFeature>();
      geoJSON.features.forEach((precinct) => shapePrecinctMap.set(`${precinct.properties.CTYNAME}_${precinct.properties.PRECINCT_I}`.toUpperCase(), precinct));
      updateShapesPrecincts(shapePrecinctMap);

      const electionNoMatch: PrecinctMappingRow[] = [];
      electionPrecinctMap.forEach((precinct, id) => {
        if (Number(precinct.score) < 90) {
          const match = electionPrecinctMap.get(id);
          if (match) electionNoMatch.push(match);
        }
      });
      updateElectionsNoMatch(electionNoMatch);

      const manualPrecinctResultsMappingMap = new Map<string, PrecinctMappingRow>();
      const manualPrecinctResults = Papa.parse<PrecinctMappingRow>(manualPrecinctResultsMapCSV, { header: true });
      manualPrecinctResults.data.forEach((precinct) => {
        const id = `${precinct.county}_${precinct.electionResultsPrecinctName}`.toUpperCase();
        manualPrecinctResultsMappingMap.set(id, precinct);
        electionPrecinctMap.set(id, precinct);
      });
      updateManualElectionResultsPrecinctsToShapeMap(manualPrecinctResultsMappingMap);

      const countiesNoMatchSet = new Set<string>();
      electionNoMatch.forEach((precinct) => countiesNoMatchSet.add(precinct.county));
      updateCountiesNoMatch([...countiesNoMatchSet.values()].sort());

      const countiesSet = new Set<string>();
      geoJSON.features.forEach((precinct) => countiesSet.add(precinct.properties.CTYNAME));
      const sortedCounties = [...countiesSet.values()].sort().filter((county) => county && county.length > 0);
      updateCounties(sortedCounties);
    };

    void loadData();
  }, []);

  const [showAllCounties, updateShowAllCounties] = useState(false);
  const countyOptions = useMemo<ComboboxOption[]>(() => {
    const countiesToUse = showAllCounties ? counties : countiesNoMatch;
    return countiesToUse.map((county) => ({ value: county, label: county }));
  }, [counties, countiesNoMatch, showAllCounties]);

  const [selectedCounty, updateSelectedCounty] = useState("APPLING");

  const electionPrecinctsInSelectedCounty = useMemo(() => {
    if (!selectedCounty || !electionResultsPrecinctsToShapeMap) return [];
    return [...electionResultsPrecinctsToShapeMap.values()]
      .filter((precinct) => precinct.county?.toUpperCase() === selectedCounty.toUpperCase())
      .sort((a, b) => (a.electionResultsPrecinctName > b.electionResultsPrecinctName ? 1 : -1));
  }, [electionResultsPrecinctsToShapeMap, selectedCounty]);

  const mapPrecinctsInSelectedCounty = useMemo(() => {
    if (!selectedCounty || !shapePrecincts) return [];
    return [...shapePrecincts.values()]
      .filter((precinct) => precinct.properties.CTYNAME === selectedCounty.toUpperCase())
      .map((precinct) => precinct.properties)
      .sort((a, b) => (a.PRECINCT_N > b.PRECINCT_N ? 1 : -1));
  }, [selectedCounty, shapePrecincts]);

  const { mapPrecinctsNotSelectedInCounty, mapPrecinctsSelectedMultipleTimesInCounty } = useMemo(() => {
    const tmpPrecinctsMapNotUsed: ShapePrecinctProperties[] = [];
    const tmpPrecinctsMapUsedMulti: ShapePrecinctProperties[] = [];
    mapPrecinctsInSelectedCounty.forEach((shapePrecinct) => {
      const shapesInElectionMap = electionPrecinctsInSelectedCounty.filter(
        (electionToMapRecord) => electionToMapRecord.precinct?.toUpperCase() === shapePrecinct.PRECINCT_I,
      );
      if (shapesInElectionMap.length === 0) tmpPrecinctsMapNotUsed.push(shapePrecinct);
      if (shapesInElectionMap.length > 1) tmpPrecinctsMapUsedMulti.push(shapePrecinct);
    });
    return {
      mapPrecinctsNotSelectedInCounty: tmpPrecinctsMapNotUsed,
      mapPrecinctsSelectedMultipleTimesInCounty: tmpPrecinctsMapUsedMulti,
    };
  }, [electionPrecinctsInSelectedCounty, mapPrecinctsInSelectedCounty]);

  const [showCSVOutputs] = useState(true);

  const convertToCSV = (manualData: Map<string, PrecinctMappingRow>) => {
    let csv = "county,precinct,mapPrecinctName,electionResultsPrecinctName,score\n";
    manualData.forEach((value) => {
      csv = `${csv}${value.county},${value.precinct},${value.mapPrecinctName},${value.electionResultsPrecinctName},${value.score}\n`;
    });
    return csv;
  };

  const precinctOptions = useMemo<ComboboxOption[]>(
    () =>
      mapPrecinctsInSelectedCounty.map((precinctShape) => ({
        value: precinctShape.PRECINCT_I,
        label: `${precinctShape.PRECINCT_N} (${precinctShape.PRECINCT_I})`,
      })),
    [mapPrecinctsInSelectedCounty],
  );

  const columns = useMemo<ColumnDef<MatchTableFeatures, PrecinctMappingRow>[]>(
    () => [
      {
        header: ({ column }) => (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
            Election Precinct Name
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        accessorKey: "electionResultsPrecinctName",
      },
      {
        header: ({ column }) => (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
            Match Score
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        accessorKey: "score",
      },
      {
        id: "man",
        header: ({ column }) => (
          <Button variant="ghost" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
            Manual
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => {
          const precinct = row.original;
          return (
            <Checkbox
              checked={Boolean(manualElectionResultsPrecinctsToShapeMap?.has(`${precinct.county}_${precinct.electionResultsPrecinctName}`.toUpperCase()))}
              disabled
            />
          );
        },
      },
      {
        header: "Precinct",
        accessorKey: "precinct",
        cell: ({ row }) => {
          const precinct = row.original;
          const key = `${precinct.county}_${precinct.electionResultsPrecinctName}`.toUpperCase();
          return (
            <Combobox
              value={manualElectionResultsPrecinctsToShapeMap?.get(key)?.precinct ?? electionResultsPrecinctsToShapeMap.get(key)?.precinct ?? ""}
              onValueChange={(value) => {
                const recordMap: PrecinctMappingRow = {
                  county: precinct.county,
                  precinct: value,
                  mapPrecinctName: "TODO",
                  electionResultsPrecinctName: precinct.electionResultsPrecinctName,
                  score: 85,
                };
                const newMap = new Map(manualElectionResultsPrecinctsToShapeMap);
                newMap.set(key, recordMap);
                electionResultsPrecinctsToShapeMap.set(key, recordMap);
                updateManualElectionResultsPrecinctsToShapeMap(newMap);
              }}
              options={precinctOptions}
            />
          );
        },
      },
    ],
    [manualElectionResultsPrecinctsToShapeMap, electionResultsPrecinctsToShapeMap, precinctOptions],
  );

  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useTable({
    data: electionPrecinctsInSelectedCounty,
    columns,
    features,
    onSortingChange: setSorting,
    state: {
      sorting,
    },
  });

  if (!electionResultNoMatch || !manualElectionResultsPrecinctsToShapeMap) return <div>Loading</div>;

  return (
    <div className="p-5">
      <div className="text-lg">Map Data</div>
      <b>County:</b>{" "}
      <Combobox
        onValueChange={(value) => {
          updateSelectedCounty(value);
        }}
        value={selectedCounty}
        options={countyOptions}
      />
      <Checkbox
        onCheckedChange={(checked) => {
          updateShowAllCounties(Boolean(checked));
        }}
        checked={showAllCounties}
      />{" "}
      All
      <br />
      <br />
      <b>Not Used:</b>{" "}
      {mapPrecinctsNotSelectedInCounty.map((shape) => (
        <span key={shape.PRECINCT_N}>
          {shape.PRECINCT_N} ({shape.PRECINCT_I}),{" "}
        </span>
      ))}
      <br />
      <b>Used Multiple Times:</b>{" "}
      {mapPrecinctsSelectedMultipleTimesInCounty.map((shape) => (
        <span key={shape.PRECINCT_N}>
          {shape.PRECINCT_N} ({shape.PRECINCT_I}),{" "}
        </span>
      ))}
      <br />
      <br />
      <div className="rounded-md border w-9/12">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>{header.isPlaceholder ? null : <table.FlexRender header={header} />}</TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {showCSVOutputs && <textarea rows={4} cols={90} readOnly value={convertToCSV(manualElectionResultsPrecinctsToShapeMap)} />}
    </div>
  );
}

interface ComboboxProps {
  value: string;
  onValueChange: (value: string) => void;
  options: ComboboxOption[];
}

export function Combobox({ value, onValueChange, options }: ComboboxProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="outline" role="combobox" aria-expanded={open} className="w-[200px] justify-between">
            {value ? options.find((option) => option.value === value)?.label : "Select option..."}
            <ChevronsUpDown className="opacity-50" />
          </Button>
        }
      />
      <PopoverContent className="w-[200px] p-0">
        <Command>
          <CommandInput placeholder="Search option..." className="h-9" />
          <CommandList>
            <CommandEmpty>No options found.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  onSelect={(nextValue) => {
                    onValueChange(nextValue);
                    setOpen(false);
                  }}
                >
                  {option.label}
                  <Check className={cn("ml-auto", value === option.value ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
