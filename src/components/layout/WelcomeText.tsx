import { useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, Compass, Layers, Map as MapIcon, ScatterChart, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardSearchParams } from "@/config/searchParams";
import { buildViewPath, type DisplayType } from "@/lib/routes";
import { useSummaryPreferences } from "@/views/VotesSummary/PreferenceContext";

export interface AnalysisPreset {
  id: string;
  label: string;
  description: string;
  displayType: DisplayType;
  icon: typeof MapIcon;
  search: Partial<DashboardSearchParams>;
  showAbsentee?: boolean;
}

export const ANALYSIS_PRESETS: readonly AnalysisPreset[] = [
  {
    id: "senate-vs-pres-swing",
    label: "2026 Senate vs. 2024 Pres Swing",
    description: "Where Ossoff outperformed or trailed Harris",
    displayType: "map",
    icon: Compass,
    search: {
      resultsElectionRaceCurrentID: "2026_general||US Senate",
      resultsElectionRacePreviousID: "2024_general||President",
      colorApproach: "voteSwing",
      elevationApproach: "none",
    },
  },
  {
    id: "split-ticket-2026",
    label: "2026 Split-Ticket (Senate vs. Gov)",
    description: "Compare US Senate and Governor margins",
    displayType: "map",
    icon: MapIcon,
    search: {
      resultsElectionRaceCurrentID: "2026_general||US Senate",
      resultsElectionRacePreviousID: "2026_general||Governor",
      colorApproach: "voteSwing",
      elevationApproach: "none",
    },
  },
  {
    id: "vap-turnout-2026",
    label: "2026 Est. VAP Turnout Map",
    description: "Votes cast as % of voting-age (18+) population",
    displayType: "map",
    icon: Sparkles,
    search: {
      resultsElectionRaceCurrentID: "2026_general||US Senate",
      colorApproach: "vapTurnout",
      elevationApproach: "none",
    },
  },
  {
    id: "college-vs-vote-share",
    label: "College % vs. Vote Share",
    description: "Vote-weighted scatter plot with regression stats",
    displayType: "scatter",
    icon: ScatterChart,
    search: {
      resultsElectionRaceCurrentID: "2026_general||US Senate",
      scatterXAxis: "collegePer",
      scatterYAxis: "voteShare",
    },
  },
  {
    id: "early-vote-pace-3d",
    label: "Early Vote Pace vs. 2022 (3D)",
    description: "3D turnout height with party color scale",
    displayType: "map",
    icon: Layers,
    search: {
      absenteeElectionBaseID: "2022_general",
      colorApproach: "voteShare",
      elevationApproach: "absenteeTurnoutSameDay",
    },
    showAbsentee: true,
  },
];

interface WelcomeTextProps {
  updateShowWelcome: (show: boolean) => void;
  countyFilter?: string | null;
}

export default function WelcomeText({ updateShowWelcome, countyFilter = null }: WelcomeTextProps) {
  const navigate = useNavigate();
  const summaryPrefs = useSummaryPreferences();

  const applyPreset = (preset: AnalysisPreset) => {
    if (preset.showAbsentee !== undefined) {
      summaryPrefs?.updateShowAbsentee(preset.showAbsentee);
    }
    void navigate({
      to: buildViewPath(preset.displayType, countyFilter),
      search: ((prev: DashboardSearchParams | undefined) => ({
        ...(prev ?? {}),
        ...preset.search,
      })) as never,
    });
  };

  return (
    <Card className="mb-5">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-xl">
          <span>Welcome to Georgia Votes Visual</span>
          <Button
            className="h-6 w-6"
            variant="ghost"
            size="icon"
            aria-label="Dismiss welcome message"
            onClick={() => {
              localStorage.setItem("welcomeShown", "true");
              updateShowWelcome(false);
            }}
          >
            <X className="size-4" />
          </Button>
        </CardTitle>
        <CardDescription>Explore Georgia election results, early voting pace, and Census demographics from 2016 to 2026.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm text-slate-700">
        <div>
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Quick Presets</div>
          <div className="grid gap-1.5">
            {ANALYSIS_PRESETS.map((preset) => {
              const Icon = preset.icon;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="group flex w-full cursor-pointer items-start gap-2.5 rounded-lg border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-slate-300 hover:bg-slate-100/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
                >
                  <Icon className="mt-0.5 size-4 shrink-0 text-slate-500 transition-colors group-hover:text-slate-900" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1 font-medium text-slate-900">
                      <span className="truncate">{preset.label}</span>
                      <ArrowUpRight className="size-3.5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-700" />
                    </div>
                    <div className="text-xs text-slate-500">{preset.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600">
          <div className="font-semibold uppercase tracking-wider text-slate-500">How to get around</div>
          <p>
            <strong className="text-slate-800">Jump to a location:</strong> Press{" "}
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-sans text-[10px]">⌘K</kbd> or click{" "}
            <strong className="text-slate-800">Search</strong> to jump directly to any county or precinct.
          </p>
          <p>
            <strong className="text-slate-800">See precinct details:</strong> Click any county and select{" "}
            <strong className="text-slate-800">Precinct Level</strong>, or zoom in on the map.
          </p>
          <p>
            <strong className="text-slate-800">Customize the view:</strong> Click <strong className="text-slate-800">Settings</strong> in the top right to
            switch races, map colors, 3D elevation, or scatter plot axes.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
