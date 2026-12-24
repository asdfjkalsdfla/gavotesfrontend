import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Globe, Loader2, MapPin, Navigation as NavigationIcon } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DEFAULT_CURRENT_ELECTION } from "@/config/defaults";
import { useElectionData } from "@/context/ElectionDataProvider";
import { useVoterSelectionContext } from "@/context/VoterSelectionContext";
import { buildApiUrl, dataFileQueryOptions } from "@/hooks/useElectionData";
import type { RawDataRow } from "@/lib/electionResults/combineElectionData";
import { formatMetricValue } from "@/config/metrics";
import { buildViewPath, type DisplayType } from "@/lib/routes";

interface LocationSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  displayType: DisplayType;
  countyFilter: string | null;
  onClearCountyFilter: () => void;
}

interface CountyEntry {
  id: string;
  county: string;
  voteShare?: number;
}

interface PrecinctEntry {
  id: string;
  county: string;
  precinct: string;
  searchText: string;
}

const MAX_COUNTIES_EMPTY = 25;
const MAX_COUNTIES_QUERY = 15;
const MAX_PRECINCTS_QUERY = 40;
const MAX_PRECINCTS_COUNTY_EMPTY = 25;

function matchesAllTokens(haystack: string, tokens: string[]): boolean {
  for (const token of tokens) {
    if (!haystack.includes(token)) return false;
  }
  return true;
}

export default function LocationSearchDialog({ open, onOpenChange, displayType, countyFilter, onClearCountyFilter }: LocationSearchDialogProps) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const { countyResults, currentElectionRace } = useElectionData();
  const { updateActiveSelection, updateIsCountyLevel, updateUserHasSetLevel } = useVoterSelectionContext();

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  // Lazily load precinct index when dialog opens (served from TanStack Query cache if already loaded)
  const precinctElectionName = currentElectionRace?.election?.name || DEFAULT_CURRENT_ELECTION;
  const precinctUrl = buildApiUrl("electionResults", "electionResultsSummary", precinctElectionName, "precinct");
  const { data: precinctRows, isLoading: isLoadingPrecincts } = useQuery(dataFileQueryOptions<RawDataRow[]>(precinctUrl, "Precinct Search Index", open));

  const counties = useMemo<CountyEntry[]>(() => {
    const entries: CountyEntry[] = [];
    countyResults.forEach((row) => {
      if (!row.CTYNAME || row.CTYNAME === "FAKECOUNTY") return;
      entries.push({
        id: row.id || row.CTYNAME,
        county: row.CTYNAME,
        voteShare: row.electionResultsCurrent?.perDemocratic,
      });
    });
    return entries.sort((a, b) => a.county.localeCompare(b.county));
  }, [countyResults]);

  const precincts = useMemo<PrecinctEntry[]>(() => {
    if (!precinctRows || !Array.isArray(precinctRows)) return [];
    const seen = new Set<string>();
    const entries: PrecinctEntry[] = [];
    for (const row of precinctRows) {
      if (!row.county || !row.precinct || row.county === "FAKECOUNTY") continue;
      const id = `${row.county}##${row.precinct}`;
      if (seen.has(id)) continue;
      seen.add(id);
      entries.push({
        id,
        county: row.county,
        precinct: row.precinct,
        searchText: `${row.county} county ${row.precinct}`.toLowerCase(),
      });
    }
    return entries.sort((a, b) => a.county.localeCompare(b.county) || a.precinct.localeCompare(b.precinct));
  }, [precinctRows]);

  const normalizedQuery = query.trim().toLowerCase();
  const tokens = useMemo(() => (normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : []), [normalizedQuery]);

  const filteredCounties = useMemo(() => {
    if (tokens.length === 0) return counties.slice(0, MAX_COUNTIES_EMPTY);
    const startsWith: CountyEntry[] = [];
    const contains: CountyEntry[] = [];
    for (const entry of counties) {
      const lower = entry.county.toLowerCase();
      if (!matchesAllTokens(lower, tokens)) continue;
      if (lower.startsWith(tokens[0])) {
        startsWith.push(entry);
      } else {
        contains.push(entry);
      }
    }
    return [...startsWith, ...contains].slice(0, MAX_COUNTIES_QUERY);
  }, [counties, tokens]);

  const filteredPrecincts = useMemo(() => {
    if (tokens.length === 0) {
      if (!countyFilter) return [];
      const countyLower = countyFilter.toLowerCase();
      return precincts.filter((p) => p.county.toLowerCase() === countyLower).slice(0, MAX_PRECINCTS_COUNTY_EMPTY);
    }

    const prefixMatches: PrecinctEntry[] = [];
    const otherMatches: PrecinctEntry[] = [];
    for (const entry of precincts) {
      if (!matchesAllTokens(entry.searchText, tokens)) continue;
      const precinctLower = entry.precinct.toLowerCase();
      if (precinctLower.startsWith(tokens[0]) || entry.county.toLowerCase().startsWith(tokens[0])) {
        prefixMatches.push(entry);
      } else {
        otherMatches.push(entry);
      }
      if (prefixMatches.length >= MAX_PRECINCTS_QUERY) break;
    }
    return [...prefixMatches, ...otherMatches].slice(0, MAX_PRECINCTS_QUERY);
  }, [precincts, tokens, countyFilter]);

  const showStatewideItem = Boolean(countyFilter) && (tokens.length === 0 || matchesAllTokens("state of georgia statewide all counties", tokens));

  const closeAndReset = () => {
    onOpenChange(false);
    setQuery("");
  };

  const handleSelectStatewide = () => {
    onClearCountyFilter();
    closeAndReset();
  };

  const handleSelectCounty = (countyName: string) => {
    updateActiveSelection(countyName);
    updateIsCountyLevel(false);
    updateUserHasSetLevel(true);
    void navigate({ to: buildViewPath(displayType, countyName), search: true });
    closeAndReset();
  };

  const handleSelectPrecinct = (entry: PrecinctEntry) => {
    updateActiveSelection(entry.id);
    updateIsCountyLevel(false);
    updateUserHasSetLevel(true);
    void navigate({ to: buildViewPath(displayType, entry.county), search: true });
    closeAndReset();
  };

  const handleDialogOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen) setQuery("");
  };

  const hasResults = showStatewideItem || filteredCounties.length > 0 || filteredPrecincts.length > 0;

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogHeader className="sr-only">
        <DialogTitle>Search Counties and Precincts</DialogTitle>
        <DialogDescription>Jump directly to any Georgia county or voting precinct.</DialogDescription>
      </DialogHeader>
      <DialogContent className="overflow-hidden p-0 sm:max-w-lg" showCloseButton={true}>
        <Command
          shouldFilter={false}
          className="[&_[cmdk-group-heading]]:text-muted-foreground **:data-[slot=command-input-wrapper]:h-12 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group]]:px-2 [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-input-wrapper]_svg]:h-4 [&_[cmdk-input-wrapper]_svg]:w-4 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2.5 [&_[cmdk-item]]:py-2"
        >
          <CommandInput placeholder="Search counties or precincts (e.g. Cobb, Fulton 01A)..." value={query} onValueChange={setQuery} />
          <CommandList className="max-h-[360px]">
            {!hasResults && !isLoadingPrecincts && <CommandEmpty>No matching counties or precincts found.</CommandEmpty>}

            {showStatewideItem && (
              <>
                <CommandGroup heading="Statewide">
                  <CommandItem value="statewide" onSelect={handleSelectStatewide}>
                    <Globe className="size-4 text-slate-400" />
                    <span className="font-medium">State of Georgia</span>
                    <span className="ml-auto text-xs text-muted-foreground">All counties</span>
                  </CommandItem>
                </CommandGroup>
                <CommandSeparator />
              </>
            )}

            {filteredCounties.length > 0 && (
              <CommandGroup
                heading={`Counties (${tokens.length === 0 ? `showing ${filteredCounties.length} of ${counties.length}` : filteredCounties.length})`}
              >
                {filteredCounties.map((entry) => (
                  <CommandItem key={entry.id} value={`county:${entry.county}`} onSelect={() => handleSelectCounty(entry.county)}>
                    <MapPin className="size-4 text-slate-400" />
                    <span className="font-medium">{entry.county}</span>
                    {entry.voteShare !== undefined && (
                      <span className="ml-auto text-xs font-medium text-muted-foreground">{formatMetricValue(entry.voteShare, "voteShare")}</span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {filteredCounties.length > 0 && (filteredPrecincts.length > 0 || isLoadingPrecincts) && <CommandSeparator />}

            {isLoadingPrecincts && (
              <div className="flex items-center gap-2 px-3 py-3 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                <span>Loading precinct index...</span>
              </div>
            )}

            {filteredPrecincts.length > 0 && (
              <CommandGroup
                heading={
                  tokens.length === 0 && countyFilter
                    ? `${countyFilter} Precincts`
                    : `Precincts (${filteredPrecincts.length}${filteredPrecincts.length === MAX_PRECINCTS_QUERY ? "+" : ""})`
                }
              >
                {filteredPrecincts.map((entry) => (
                  <CommandItem key={entry.id} value={`precinct:${entry.id}`} onSelect={() => handleSelectPrecinct(entry)}>
                    <NavigationIcon className="size-3.5 shrink-0 text-slate-400" />
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-slate-900">{entry.county}</span>
                      <span className="mx-1.5 text-slate-400">—</span>
                      <span className="font-medium text-slate-700">{entry.precinct}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {tokens.length === 0 && !countyFilter && !isLoadingPrecincts && (
              <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">
                Type a county or precinct name to search across all {counties.length} counties and {precincts.length.toLocaleString()} precincts.
              </div>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
