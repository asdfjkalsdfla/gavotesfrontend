import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useElectionSelection } from "@/context/ElectionSelectionContext";
import { useElectionData } from "@/context/ElectionDataProvider";
import { useMapPreference } from "./VotesMap/PreferenceContext";
import { useScatterPreference } from "./VotesScatter/PreferenceContext";
import { useSummaryPreferences } from "./VotesSummary/PreferenceContext";
import { MAP_COLOR_METRICS, MAP_ELEVATION_METRICS, SCATTER_X_METRICS, SCATTER_Y_METRICS, getMetricSelectItems } from "@/config/metrics";
import type { DisplayType } from "@/lib/routes";

const SCATTER_X_AXIS_OPTIONS = getMetricSelectItems(SCATTER_X_METRICS, "scatter");
const SCATTER_Y_AXIS_OPTIONS = getMetricSelectItems(SCATTER_Y_METRICS, "scatter");
const COLOR_APPROACH_OPTIONS = getMetricSelectItems(MAP_COLOR_METRICS, "map");
const ELEVATION_APPROACH_OPTIONS = getMetricSelectItems(MAP_ELEVATION_METRICS, "map");

interface VoteMapOptionsProps {
  updateShowOptions: (show: boolean) => void;
  displayType: DisplayType;
}

export default function VoteMapSelectItems({ updateShowOptions, displayType }: VoteMapOptionsProps) {
  const {
    absenteeElectionBaseID,
    updateAbsenteeElectionBaseID,
    resultsElectionRaceCurrentID,
    updateResultsElectionRaceCurrentID,
    resultsElectionRacePreviousID,
    updateResultsElectionRacePreviousID,
  } = useElectionSelection();
  const mapPrefs = useMapPreference();
  const scatterPrefs = useScatterPreference();
  const summaryPrefs = useSummaryPreferences();
  const { elections } = useElectionData();

  if (!mapPrefs || !scatterPrefs || !summaryPrefs) return null;

  const { elevationApproach, updateElevationApproach, colorApproach, updateColorApproach } = mapPrefs;
  const { scatterXAxis, updateScatterXAxis, scatterYAxis, updateScatterYAxis } = scatterPrefs;
  const {
    showVoteMode,
    updateShowVoteMode,
    showDemographics,
    updateShowDemographics,
    showAbsentee,
    updateShowAbsentee,
    showCumulativeVotes,
    updateShowCumulativeVotes,
  } = summaryPrefs;

  const electionRaceOptions = elections
    .filter((election) => !election.isCurrentElection)
    .flatMap((election) =>
      (election.races || []).map((race) => ({
        value: `${election.name}||${race.name}`,
        label: `${election.label} - ${race.name}`,
      })),
    );

  const electionOptions = elections.filter((election) => !election.isCurrentElection).map((election) => ({ value: election.name, label: election.label }));

  return (
    <Card className="mb-5">
      <CardHeader className="pb-3">
        <CardTitle className="text-2xl">
          Options
          <span className="float-right">
            <Button
              className="h-6 w-6"
              variant="ghost"
              size="icon"
              onClick={() => {
                updateShowOptions(false);
              }}
            >
              <X />
            </Button>
          </span>
        </CardTitle>
        <CardDescription>Set what&apos;s displayed</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-1">
        {(displayType === "scatter" || displayType === "map") && (
          <div className="mb-5">
            <div className="flex font-bold">Display Strategy</div>
            {displayType === "scatter" && (
              <>
                <div className="flex flex-col space-y-1.5">
                  <label htmlFor="xaxis">X Axis</label>
                  <Select
                    onValueChange={(value) => {
                      if (value) updateScatterXAxis(value);
                    }}
                    value={scatterXAxis}
                    items={SCATTER_X_AXIS_OPTIONS}
                  >
                    <SelectTrigger id="xaxis" className="w-full">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(SCATTER_X_AXIS_OPTIONS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col space-y-1.5">
                  <label htmlFor="yaxis">Y Axis</label>
                  <Select
                    onValueChange={(value) => {
                      if (value) updateScatterYAxis(value);
                    }}
                    value={scatterYAxis}
                    items={SCATTER_Y_AXIS_OPTIONS}
                  >
                    <SelectTrigger id="yaxis" className="w-full">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(SCATTER_Y_AXIS_OPTIONS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            {displayType === "map" && (
              <>
                <div className="flex flex-col space-y-1.5">
                  <label htmlFor="colorApproach">Colors Show</label>
                  <Select
                    onValueChange={(value) => {
                      if (value) updateColorApproach(value);
                    }}
                    value={colorApproach}
                    items={COLOR_APPROACH_OPTIONS}
                  >
                    <SelectTrigger id="colorApproach" className="w-full">
                      <SelectValue placeholder="Color Based On" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(COLOR_APPROACH_OPTIONS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col space-y-1.5">
                  <label htmlFor="elevationApproach">Elevation Shows</label>
                  <Select
                    onValueChange={(value) => {
                      if (value) updateElevationApproach(value);
                    }}
                    value={elevationApproach}
                    items={ELEVATION_APPROACH_OPTIONS}
                  >
                    <SelectTrigger id="elevationApproach" className="w-full">
                      <SelectValue placeholder="Elevation Based On" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(ELEVATION_APPROACH_OPTIONS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
          </div>
        )}
        <div className="mb-5">
          <div className="flex font-bold">Election Results</div>
          <div className="flex flex-col space-y-1.5">
            <label htmlFor="currentElection">Current</label>
            <Select
              value={resultsElectionRaceCurrentID}
              onValueChange={(value) => {
                if (value) updateResultsElectionRaceCurrentID(value);
              }}
              items={electionRaceOptions}
            >
              <SelectTrigger id="currentElection" className="w-full">
                <SelectValue placeholder="Current Race" />
              </SelectTrigger>
              <SelectContent>
                {electionRaceOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col space-y-1.5">
            <label htmlFor="prevElection">Compared to </label>
            <Select
              value={resultsElectionRacePreviousID}
              onValueChange={(value) => {
                if (value) updateResultsElectionRacePreviousID(value);
              }}
              items={electionRaceOptions}
            >
              <SelectTrigger id="prevElection" className="w-full">
                <SelectValue placeholder="Previous Race" />
              </SelectTrigger>
              <SelectContent>
                {electionRaceOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {(elevationApproach !== "none" || displayType === "table") && (
          <div className="mb-5">
            <div className="flex font-bold">Absentee Ballots</div>
            <div className="flex flex-col space-y-1.5">
              <label htmlFor="comparedTo">Compared to </label>
              <Select
                value={absenteeElectionBaseID}
                onValueChange={(value) => {
                  if (value) updateAbsenteeElectionBaseID(value);
                }}
                items={electionOptions}
              >
                <SelectTrigger id="comparedTo" className="w-full">
                  <SelectValue placeholder="Base Election" />
                </SelectTrigger>
                <SelectContent>
                  {electionOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <div className="flex font-bold">Selected County/Precinct Data</div>
        <div className="flex flex-col gap-2">
          <div className="items-top flex space-x-2">
            <Checkbox
              id="absBallots"
              onCheckedChange={(checked) => {
                updateShowAbsentee(Boolean(checked));
              }}
              checked={showAbsentee}
            />
            <div className="grid gap-1.5 leading-none">
              <label htmlFor="absBallots" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Absentee Ballots
              </label>
            </div>
          </div>
          {showAbsentee && (
            <div className="items-top flex space-x-2 ml-4">
              <Checkbox
                id="showCumulativeVotes"
                onCheckedChange={(checked) => {
                  updateShowCumulativeVotes(Boolean(checked));
                }}
                checked={showCumulativeVotes}
              />
              <div className="grid gap-1.5 leading-none">
                <label htmlFor="showCumulativeVotes" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  Cumulative Votes vs. Exact
                </label>
              </div>
            </div>
          )}
          <div className="items-top flex space-x-2">
            <Checkbox
              id="showVoteMode"
              onCheckedChange={(checked) => {
                updateShowVoteMode(Boolean(checked));
              }}
              checked={showVoteMode}
            />
            <div className="grid gap-1.5 leading-none">
              <label htmlFor="showVoteMode" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Votes by Mode
              </label>
            </div>
          </div>

          <div className="items-top flex space-x-2">
            <Checkbox
              id="showDemographics"
              onCheckedChange={(checked) => {
                updateShowDemographics(Boolean(checked));
              }}
              checked={showDemographics}
            />
            <div className="grid gap-1.5 leading-none">
              <label htmlFor="showDemographics" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Demographics
              </label>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
